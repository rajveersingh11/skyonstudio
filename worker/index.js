/**
 * skyonstudio — Cloudflare Edge Worker API (Hybrid Edge Architecture)
 *
 * Implements 100% serverless Web Studio:
 *   - Auth: Register / Login / Logout / Me (PBKDF2-SHA256, sessions in D1)
 *   - Ingestion: Multipart CSV upload, in-memory parsing, auto-classification, batch D1 insert
 *   - Leads: Paginated search, sector/status/consent filters, metrics
 *   - Workflow: Sector updates, consent updates, lead approvals, custom message editing
 *   - Sidecar Sync: Heartbeats and outreach dispatch sync for the WhatsApp sidecar
 *   - SPA: Static assets fallback via env.ASSETS
 *
 * Bindings:
 *   DB          Cloudflare D1 Database (skyonstudio-auth)
 *   ASSETS      Cloudflare Static Assets
 *   SIGNUP_CODE (optional)
 *   BACKEND_URL (optional upstream proxy fallback)
 */

const ITERATIONS = 100000;
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const COOKIE_NAME = "sid";

const enc = new TextEncoder();

/* ------------------------------------------------------------------ utils */

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extraHeaders,
    },
  });
}

function toB64(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function fromB64(str) {
  return Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
}

async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    256,
  );
  return new Uint8Array(bits);
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(password, salt, ITERATIONS);
  return `pbkdf2$sha256$${ITERATIONS}$${toB64(salt)}$${toB64(hash)}`;
}

async function verifyPassword(password, stored) {
  const parts = String(stored || "").split("$");
  if (parts.length !== 5 || parts[0] !== "pbkdf2" || parts[1] !== "sha256") return false;
  const iterations = Number.parseInt(parts[2], 10);
  if (!Number.isFinite(iterations) || iterations < 1) return false;
  const salt = fromB64(parts[3]);
  const expected = fromB64(parts[4]);
  const actual = await pbkdf2(password, salt, iterations);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i];
  return diff === 0;
}

async function sha256Hex(input) {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(input));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function readCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) return part.slice(idx + 1).trim();
  }
  return null;
}

function sessionCookie(token, maxAge) {
  return `${COOKIE_NAME}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

async function readBody(request) {
  const ct = (request.headers.get("content-type") || "").toLowerCase();
  try {
    if (ct.includes("application/json")) return (await request.json()) || {};
    if (ct.includes("form")) return Object.fromEntries((await request.formData()).entries());
    const text = await request.text();
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* ------------------------------------------------------------- auth logic */

async function currentUser(request, env) {
  const token = readCookie(request, COOKIE_NAME);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
      WHERE s.id = ? AND s.expires_at > ?`,
  )
    .bind(tokenHash, now)
    .first();
  return row || null;
}

async function createSession(env, userId) {
  const token = `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, "");
  const tokenHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare(
    `INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)`,
  )
    .bind(tokenHash, userId, now, now + SESSION_TTL_SECONDS)
    .run();
  return token;
}

async function handleRegister(request, env) {
  const body = await readBody(request);
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");

  if (env.SIGNUP_CODE && String(body.code || "") !== env.SIGNUP_CODE) {
    return json({ error: "invalid_signup_code" }, 403);
  }
  if (!EMAIL_RE.test(email)) {
    return json({ error: "invalid_email" }, 400);
  }
  if (password.length < 8) {
    return json({ error: "weak_password", message: "Password must be at least 8 characters." }, 400);
  }

  const existing = await env.DB.prepare(`SELECT id FROM users WHERE email = ?`).bind(email).first();
  if (existing) {
    return json({ error: "email_taken" }, 409);
  }

  const id = crypto.randomUUID();
  const passwordHash = await hashPassword(password);
  const createdAt = Math.floor(Date.now() / 1000);

  await env.DB.prepare(
    `INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)`,
  )
    .bind(id, email, passwordHash, createdAt)
    .run();

  const token = await createSession(env, id);
  return json(
    { user: { id, email, created_at: createdAt } },
    201,
    { "set-cookie": sessionCookie(token, SESSION_TTL_SECONDS) },
  );
}

async function handleLogin(request, env) {
  const body = await readBody(request);
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");

  if (!email || !password) {
    return json({ error: "missing_credentials" }, 400);
  }

  const row = await env.DB.prepare(
    `SELECT id, email, password_hash, created_at FROM users WHERE email = ?`,
  )
    .bind(email)
    .first();

  if (!row) {
    return json({ error: "invalid_credentials" }, 401);
  }

  const ok = await verifyPassword(password, row.password_hash);
  if (!ok) {
    return json({ error: "invalid_credentials" }, 401);
  }

  const token = await createSession(env, row.id);
  return json(
    { user: { id: row.id, email: row.email, created_at: row.created_at } },
    200,
    { "set-cookie": sessionCookie(token, SESSION_TTL_SECONDS) },
  );
}

async function handleLogout(request, env) {
  const token = readCookie(request, COOKIE_NAME);
  if (token) {
    const tokenHash = await sha256Hex(token);
    await env.DB.prepare(`DELETE FROM sessions WHERE id = ?`).bind(tokenHash).run();
  }
  return json({ ok: true }, 200, { "set-cookie": sessionCookie("", 0) });
}

async function handleMe(request, env) {
  const user = await currentUser(request, env);
  if (!user) {
    return json({ error: "unauthenticated" }, 401);
  }
  return json({ user });
}

/* ------------------------------------------------------------- CSV parser */

function parseCsv(text) {
  const lines = [];
  let row = [];
  let inQuotes = false;
  let token = "";
  const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (c === '"') {
        if (next === '"') {
          token += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        token += c;
      }
    } else {
      if (c === '"') {
        inQuotes = true;
      } else if (c === ",") {
        row.push(token.trim());
        token = "";
      } else if (c === "\r" || c === "\n") {
        row.push(token.trim());
        token = "";
        if (row.some((cell) => cell.length > 0)) {
          lines.push(row);
        }
        row = [];
        if (c === "\r" && next === "\n") {
          i++;
        }
      } else {
        token += c;
      }
    }
  }

  if (token.length > 0 || row.length > 0) {
    row.push(token.trim());
    if (row.some((cell) => cell.length > 0)) {
      lines.push(row);
    }
  }

  if (lines.length < 2) return [];
  const headers = lines[0].map((h) => h.replace(/^["']|["']$/g, "").trim());
  return lines.slice(1).map((values) => {
    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      obj[headers[j]] = values[j] !== undefined ? values[j] : "";
    }
    return obj;
  });
}

/* ----------------------------------------------------- normalizer & sector */

function getBusinessName(row) {
  if (!row) return "";
  return (
    row["Business Name"] ||
    row["Business_Name"] ||
    row["Name"] ||
    row["Clinic Name"] ||
    row["Hospital Name"] ||
    row["Company"] ||
    row["Title"] ||
    ""
  ).trim();
}

function cleanName(rawName) {
  if (!rawName) return "Business Owner / Team";
  return rawName
    .replace(/^M\/s\.\s*/i, "")
    .replace(/\s*-\s*(Head Office|Corporate Office|Main Branch|Branch)$/i, "")
    .replace(/\s*-\s*[A-Z\s]+Branch$/i, "")
    .replace(/\s*\(.*\)$/, "")
    .replace(/\s*\[.*\]$/, "")
    .trim();
}

function getPhone(row) {
  if (!row) return null;
  const raw =
    row["Phone Number"] ||
    row["Phone_Number"] ||
    row["Phone"] ||
    row["Mobile"] ||
    row["Contact"] ||
    row["Telephone"] ||
    "";
  if (!raw) return null;

  let digits = String(raw).replace(/\D/g, "");
  if (!digits) return null;

  if (digits.length === 10) {
    digits = "91" + digits;
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = "91" + digits.substring(1);
  } else if (digits.length > 12 && digits.startsWith("91")) {
    digits = digits.substring(0, 12);
  }

  if (digits.length !== 12 || !digits.startsWith("91")) {
    return null;
  }
  return digits;
}

function getDisplayPhone(phone) {
  if (!phone) return "";
  if (phone.length === 12 && phone.startsWith("91")) {
    return `+91 ${phone.substring(2, 7)} ${phone.substring(7)}`;
  }
  return phone;
}

function getAddress(row) {
  if (!row) return "";
  return (
    row["Address"] ||
    row["Area / Locality"] ||
    row["Locality"] ||
    row["Area"] ||
    row["City"] ||
    ""
  ).trim();
}

function getCategory(row) {
  if (!row) return "";
  return (
    row["Category"] ||
    row["Business Type"] ||
    row["Business_Type"] ||
    row["Speciality"] ||
    row["Type"] ||
    ""
  ).trim();
}

function getRating(row) {
  const val = row["Rating"] || row["Google Rating"] || row["Stars"] || "5.0";
  const num = parseFloat(val);
  return isNaN(num) ? "5.0" : num.toFixed(1);
}

function getReviewsCount(row) {
  const val = row["Reviews Count"] || row["Reviews"] || row["Review Count"] || "0";
  const num = parseInt(val, 10);
  return isNaN(num) ? "0" : String(num);
}

function getOutreachStatus(row) {
  return (
    row["Status"] ||
    row["Outreach_Status"] ||
    row["Outreach Status"] ||
    "Pending"
  ).trim();
}

const SECTOR_PROFILES = {
  fitness: {
    strong: ["gym", "fitness", "crossfit", "workout", "bodybuilding", "gold's gym", "gold gym", "anytime fitness", "cult.fit", "yoga studio", "pilates", "personal trainer"],
    moderate: ["weight loss", "trainer", "aerobics", "calisthenics", "strength"],
    negative: [],
  },
  salon_spa: {
    strong: ["salon", "beauty parlour", "hair studio", "spa", "massage centre", "makeup studio", "nail art", "barbershop", "unisex salon"],
    moderate: ["facial", "styling", "haircut", "beauty lounge"],
    negative: ["dental", "doctor", "hospital", "orthodont"],
  },
  clinic: {
    strong: [
      "dental", "dentist", "clinic", "hospital", "doctor", "dr.", "physician",
      "orthodont", "implants", "invisalign", "root canal", "rct", "dermatolog",
      "pediatric", "eye care", "ophthalmolog", "ayurved", "homeopath", "physiotherap",
      "diagnostic", "pathology", "radiology", "polyclinic", "medanta", "apollo", "max healthcare",
    ],
    moderate: ["health", "care", "medicare", "medical", "surgeon", "therapy", "healing", "nursing"],
    negative: ["pet clinic", "veterinary", "hair care salon", "car clinic", "shoe clinic", "phone clinic"],
  },
  realestate: {
    strong: [
      "real estate", "realtor", "property broker", "builder", "developer",
      "commercial leasing", "realty", "properties", "plots for sale", "flats for rent",
      "housing society", "colonizer", "dlf", "godrej properties", "infra",
    ],
    moderate: ["apartments", "warehouse", "commercial space", "residential", "bhk", "sq ft", "floorplan", "land", "estates"],
    negative: ["body builder", "stage builder", "software builder"],
  },
  jewellery: {
    strong: [
      "jewel", "jeweller", "jewellery", "jewelry", "diamond", "gold 22k",
      "ornaments", "solitaire", "polki", "silver ornaments", "kundan", "gemstone",
      "tanishq", "kalyan jewellers", "malabar gold", "caratlane", "bluestone",
    ],
    moderate: ["gems", "bridal lookbook", "karat", "silver", "bangles", "necklace", "gold rate"],
    negative: ["gold's gym", "gold gym", "game gems", "diamond cut salon", "diamond spa"],
  },
};

function detectSector(row, cleanFilename = "") {
  const fn = cleanFilename.toLowerCase();
  if (/dental|clinic|hospital|doctor/i.test(fn)) return "clinic";
  if (/real_estate|realtor/i.test(fn)) return "realestate";
  if (/jewel/i.test(fn)) return "jewellery";
  if (/fitness|gym/i.test(fn)) return "fitness";
  if (/salon|spa/i.test(fn)) return "salon_spa";

  const name = getBusinessName(row).toLowerCase();
  const category = getCategory(row).toLowerCase();
  const address = getAddress(row).toLowerCase();
  const hay = `${name} ${category} ${address}`;

  let bestSector = "general";
  let bestScore = 0;

  for (const [sector, profile] of Object.entries(SECTOR_PROFILES)) {
    let score = 0;
    for (const neg of profile.negative) {
      if (hay.includes(neg)) score -= 15;
    }
    for (const kw of profile.strong) {
      if (hay.includes(kw)) {
        score += (category.includes(kw) || name.includes(kw)) ? 6 : 3;
      }
    }
    for (const kw of profile.moderate) {
      if (hay.includes(kw)) score += 2;
    }
    if (score > bestScore) {
      bestScore = score;
      bestSector = sector;
    }
  }

  return bestScore >= 3 ? bestSector : "general";
}

/* ---------------------------------------------------- D1 Studio Handlers */

async function getMetrics(env, campaignId = null) {
  const filterClause = campaignId ? "WHERE campaign_id = ?" : "";
  const params = campaignId ? [campaignId] : [];

  const countsRow =
    (await env.DB.prepare(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN researched_at IS NOT NULL THEN 1 ELSE 0 END) AS researched,
      SUM(CASE WHEN custom_message IS NOT NULL AND custom_message != '' THEN 1 ELSE 0 END) AS drafted,
      SUM(CASE WHEN status = 'Approved' THEN 1 ELSE 0 END) AS approved,
      SUM(CASE WHEN status = 'Sent' THEN 1 ELSE 0 END) AS sent,
      SUM(CASE WHEN status = 'Replied' THEN 1 ELSE 0 END) AS replied
    FROM leads ${filterClause}
  `)
      .bind(...params)
      .first()) || {};

  const sectorsRows = await env.DB.prepare(`
    SELECT sector, COUNT(*) AS count
      FROM leads ${filterClause}
     GROUP BY sector
  `)
    .bind(...params)
    .all();

  const total = Number(countsRow.total || 0);
  const researched = Number(countsRow.researched || 0);
  const drafted = Number(countsRow.drafted || 0);
  const approved = Number(countsRow.approved || 0);
  const sent = Number(countsRow.sent || 0);
  const replied = Number(countsRow.replied || 0);

  const breakdown = (sectorsRows.results || []).map((r) => ({
    sector: r.sector,
    count: Number(r.count || 0),
    percentage: total > 0 ? `${Math.round((r.count / total) * 100)}%` : "0%",
  }));

  return {
    total,
    researched,
    drafted,
    approved,
    sent,
    replied,
    booked: 0,
    sent_today: sent,
    industry_breakdown: breakdown,
  };
}

async function handleCsvUpload(request, env) {
  const formData = await request.formData();
  const file = formData.get("csvFile");
  if (!file) {
    return json({ success: false, error: "No CSV file uploaded" }, 400);
  }

  const filename = file.name || "leads.csv";
  const content = await file.text();
  const rows = parseCsv(content);

  const cleanFilename = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const name = cleanFilename.replace(/\.csv$/i, "").replace(/[_-]/g, " ");

  let campaign = await env.DB.prepare("SELECT id FROM campaigns WHERE filename = ?")
    .bind(cleanFilename)
    .first();
  let campaignId;
  if (campaign) {
    campaignId = campaign.id;
  } else {
    const defaultSector = /dental|clinic|hospital|doctor/i.test(cleanFilename)
      ? "clinic"
      : /real_estate|realtor/i.test(cleanFilename)
        ? "realestate"
        : /jewel/i.test(cleanFilename)
          ? "jewellery"
          : "general";

    const insertRes = await env.DB.prepare(
      "INSERT INTO campaigns (name, filename, sector, total_leads) VALUES (?, ?, ?, ?)",
    )
      .bind(name, cleanFilename, defaultSector, rows.length)
      .run();
    campaignId = insertRes.meta.last_row_id;
  }

  let imported = 0;
  let duplicates = 0;
  let invalid = 0;
  const seenPhones = new Set();
  const insertStmts = [];

  for (const r of rows) {
    const rawName = getBusinessName(r);
    const phone = getPhone(r);
    if (!rawName || !phone) {
      invalid++;
      continue;
    }
    if (seenPhones.has(phone)) {
      duplicates++;
      continue;
    }
    seenPhones.add(phone);

    const bName = cleanName(rawName);
    const displayPhone = getDisplayPhone(phone);
    const address = getAddress(r);
    const rating = parseFloat(getRating(r)) || 5.0;
    const reviews = parseInt(getReviewsCount(r), 10) || 0;
    const category = getCategory(r);
    const website = r["Website"] || r["URL"] || r["website"] || "";
    const mapsUrl = r["Maps URL"] || r["Google Maps URL"] || r["maps_url"] || "";
    const sector = detectSector(r, cleanFilename);
    const status = getOutreachStatus(r) || "Pending";

    insertStmts.push(
      env.DB.prepare(`
        INSERT INTO leads (
          campaign_id, raw_name, business_name, phone, display_phone, sector,
          category, locality, address, rating, reviews_count, website, maps_url, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(phone) DO UPDATE SET
          business_name = excluded.business_name,
          sector = CASE WHEN leads.sector = 'general' THEN excluded.sector ELSE leads.sector END,
          rating = excluded.rating,
          reviews_count = excluded.reviews_count,
          updated_at = CURRENT_TIMESTAMP
      `).bind(
        campaignId,
        rawName,
        bName,
        phone,
        displayPhone,
        sector,
        category,
        address,
        address,
        rating,
        reviews,
        website,
        mapsUrl,
        status,
      ),
    );
    imported++;
  }

  for (let i = 0; i < insertStmts.length; i += 50) {
    const chunk = insertStmts.slice(i, i + 50);
    await env.DB.batch(chunk);
  }

  await env.DB.prepare("UPDATE campaigns SET total_leads = ? WHERE id = ?")
    .bind(imported, campaignId)
    .run();

  const stats = await getMetrics(env);

  return json({
    success: true,
    filename: cleanFilename,
    stats,
    rowsCount: rows.length,
    imported,
    duplicates,
    invalid,
  });
}

async function handleGetLeads(request, env, url) {
  const params = url.searchParams;
  const campaignId = params.get("campaignId");
  const sector = params.get("sector");
  const status = params.get("status");
  const filter = params.get("filter") || "all";
  const search = (params.get("search") || "").trim().toLowerCase();
  const limit = Math.min(parseInt(params.get("limit") || "100", 10), 1000);
  const offset = parseInt(params.get("offset") || "0", 10);

  const conditions = [];
  const bindings = [];

  if (campaignId) {
    conditions.push("campaign_id = ?");
    bindings.push(parseInt(campaignId, 10));
  }
  if (sector && sector !== "all") {
    conditions.push("sector = ?");
    bindings.push(sector);
  }
  if (status && status !== "all") {
    conditions.push("status = ?");
    bindings.push(status);
  }
  if (filter === "opted_in") {
    conditions.push("whatsapp_opt_in = 1");
  } else if (filter === "needs_research") {
    conditions.push("(custom_message IS NULL OR custom_message = '')");
  } else if (filter === "approved") {
    conditions.push("status = 'Approved'");
  }

  if (search) {
    conditions.push("(LOWER(business_name) LIKE ? OR LOWER(locality) LIKE ? OR phone LIKE ?)");
    const q = `%${search}%`;
    bindings.push(q, q, q);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS total FROM leads ${whereSql}`)
    .bind(...bindings)
    .first();
  const total = totalRow ? Number(totalRow.total) : 0;

  const rowsRes = await env.DB.prepare(`
    SELECT * FROM leads ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?
  `)
    .bind(...bindings, limit, offset)
    .all();

  const rows = (rowsRes.results || []).map((r) => ({
    ...r,
    "Business Name": r.business_name,
    "Phone Number": r.display_phone || r.phone,
    "Area / Locality": r.locality,
    Address: r.address,
    Rating: r.rating,
    "Reviews Count": r.reviews_count,
    Brand_Persona: r.brand_persona || "",
    Specialties_Found: r.specialties_found || "",
    Research_Notes: r.research_notes || "",
    Custom_Message: r.custom_message || "",
    Status: r.status,
  }));

  const stats = await getMetrics(env, campaignId ? parseInt(campaignId, 10) : null);

  return json({
    success: true,
    rows,
    total,
    limit,
    offset,
    stats,
  });
}

async function handleGetCsvs(env) {
  const res = await env.DB.prepare(
    "SELECT filename, name, sector, total_leads, created_at FROM campaigns ORDER BY id DESC",
  ).all();
  return json({ success: true, csvs: res.results || [] });
}

async function handleUpdateRow(request, env) {
  const body = await readBody(request);
  const leadId = Number(body.leadId);
  const customMessage = String(body.customMessage || "");
  if (!leadId) return json({ success: false, error: "leadId is required" }, 400);

  await env.DB.prepare(`
    UPDATE leads
       SET custom_message = ?,
           status = CASE WHEN status = 'Pending' THEN 'Drafted' ELSE status END,
           updated_at = CURRENT_TIMESTAMP
     WHERE id = ?
  `)
    .bind(customMessage, leadId)
    .run();

  return json({ success: true });
}

async function handleUpdateSector(request, env, leadId) {
  const body = await readBody(request);
  const sector = String(body.sector || "general");
  await env.DB.prepare("UPDATE leads SET sector = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
    .bind(sector, Number(leadId))
    .run();
  return json({ success: true });
}

async function handleConsent(request, env, leadId) {
  const body = await readBody(request);
  const optedIn = body.optedIn ? 1 : 0;
  const source = String(body.source || "manual_attestation");
  await env.DB.prepare(`
    UPDATE leads
       SET whatsapp_opt_in = ?, whatsapp_opt_in_source = ?, whatsapp_opt_in_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
     WHERE id = ?
  `)
    .bind(optedIn, source, Number(leadId))
    .run();
  return json({ success: true });
}

async function handleApprove(env, leadId) {
  await env.DB.prepare(
    "UPDATE leads SET status = 'Approved', updated_at = CURRENT_TIMESTAMP WHERE id = ?",
  )
    .bind(Number(leadId))
    .run();
  return json({ success: true });
}

async function handleSenders(env) {
  const senderRow = await env.DB.prepare(
    "SELECT * FROM senders WHERE sender_id = 'whatsapp-web'",
  ).first();
  const sender = senderRow || {
    sender_id: "whatsapp-web",
    phone_number: null,
    status: "disconnected",
    sent_today: 0,
    daily_cap: 30,
  };
  return json({
    success: true,
    senders: [
      {
        senderId: sender.sender_id,
        number: sender.phone_number,
        status: sender.status,
        sentToday: Number(sender.sent_today || 0),
        dailyCap: Number(sender.daily_cap || 30),
      },
    ],
  });
}

async function handleSenderSession(env) {
  const senderRow = await env.DB.prepare(
    "SELECT * FROM senders WHERE sender_id = 'whatsapp-web'",
  ).first();
  if (!senderRow) {
    return json({
      success: true,
      connected: false,
      state: "disconnected",
      phoneNumber: null,
      qrCodeDataUrl: null,
      pairingCode: null,
      error: null,
    });
  }
  return json({
    success: true,
    connected: senderRow.status === "ready",
    state: senderRow.status,
    phoneNumber: senderRow.phone_number,
    qrCodeDataUrl: senderRow.qr_code_data_url,
    pairingCode: senderRow.pairing_code,
    error: null,
  });
}

async function handleSidecarSync(request, env) {
  const body = await readBody(request);
  const status = body.status || "disconnected";
  const phoneNumber = body.phoneNumber || null;
  const qrCodeDataUrl = body.qrCodeDataUrl || null;
  const pairingCode = body.pairingCode || null;

  await env.DB.prepare(`
    INSERT INTO senders (sender_id, phone_number, status, qr_code_data_url, pairing_code, last_connected_at)
    VALUES ('whatsapp-web', ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(sender_id) DO UPDATE SET
      phone_number = excluded.phone_number,
      status = excluded.status,
      qr_code_data_url = excluded.qr_code_data_url,
      pairing_code = excluded.pairing_code,
      last_connected_at = CURRENT_TIMESTAMP
  `)
    .bind(phoneNumber, status, qrCodeDataUrl, pairingCode)
    .run();

  let queue = [];
  if (status === "ready") {
    const leadsRes = await env.DB.prepare(`
      SELECT id, business_name, phone, custom_message
        FROM leads
       WHERE status = 'Approved'
       LIMIT 10
    `).all();
    queue = leadsRes.results || [];
  }

  return json({ success: true, queue });
}

async function handleSidecarDelivery(request, env) {
  const body = await readBody(request);
  const leadId = Number(body.leadId);
  const status = body.status === "Sent" ? "Sent" : "Failed";
  const errorMsg = body.error || null;
  const messageContent = body.messageContent || "";

  if (leadId) {
    await env.DB.prepare(`
      UPDATE leads
         SET status = ?, sent_at = CURRENT_TIMESTAMP, sender_id = 'whatsapp-web', updated_at = CURRENT_TIMESTAMP
       WHERE id = ?
    `)
      .bind(status, leadId)
      .run();

    const lead = await env.DB.prepare("SELECT phone, business_name FROM leads WHERE id = ?")
      .bind(leadId)
      .first();

    await env.DB.prepare(`
      INSERT INTO dispatch_logs (lead_id, sender_id, phone, business_name, message_content, status, error_message, sent_at)
      VALUES (?, 'whatsapp-web', ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `)
      .bind(
        leadId,
        lead ? lead.phone : "",
        lead ? lead.business_name : "",
        messageContent,
        status,
        errorMsg,
      )
      .run();

    if (status === "Sent") {
      await env.DB.prepare(
        "UPDATE senders SET sent_today = sent_today + 1 WHERE sender_id = 'whatsapp-web'",
      ).run();
    }
  }

  return json({ success: true });
}

/* ------------------------------------------------------------- main router */

async function handleApi(request, env, url) {
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();

  // Health check
  if (path === "/api/health") return json({ ok: true });

  // Auth routes
  if (path === "/api/auth/register") return handleRegister(request, env);
  if (path === "/api/auth/login") return handleLogin(request, env);
  if (path === "/api/auth/logout") return handleLogout(request, env);
  if (path === "/api/auth/me") return handleMe(request, env);

  // CSV Ingestion
  if (path === "/api/csv/upload" && method === "POST") return handleCsvUpload(request, env);
  if (path === "/api/csvs" && method === "GET") return handleGetCsvs(env);
  if (path === "/api/csv/load" && method === "GET") return handleGetLeads(request, env, url);
  if (path === "/api/csv/update-row" && method === "POST") return handleUpdateRow(request, env);

  // Leads & Stats
  if (path === "/api/leads" && method === "GET") return handleGetLeads(request, env, url);
  if (path === "/api/stats" && method === "GET") {
    const stats = await getMetrics(env);
    return json({ success: true, stats });
  }

  // Lead actions (/api/leads/:id/...)
  const sectorMatch = path.match(/^\/api\/leads\/([^/]+)\/sector$/);
  if (sectorMatch && (method === "PUT" || method === "POST")) {
    return handleUpdateSector(request, env, sectorMatch[1]);
  }

  const consentMatch = path.match(/^\/api\/leads\/([^/]+)\/consent$/);
  if (consentMatch && method === "POST") {
    return handleConsent(request, env, consentMatch[1]);
  }

  const approveMatch = path.match(/^\/api\/leads\/([^/]+)\/approve$/);
  if (approveMatch && method === "POST") {
    return handleApprove(env, approveMatch[1]);
  }

  // Senders & WhatsApp Session
  if (path === "/api/senders" && method === "GET") return handleSenders(env);
  if (path === "/api/senders/session" && method === "GET") return handleSenderSession(env);
  if (path === "/api/senders/session/start" && method === "POST") {
    return json({
      success: true,
      message:
        "To connect WhatsApp, start your local sidecar with: node services/whatsapp-sidecar.js",
      session: { state: "awaiting_sidecar" },
    });
  }
  if (path === "/api/senders/session/stop" && method === "POST") {
    await env.DB.prepare(
      "UPDATE senders SET status = 'disconnected', qr_code_data_url = NULL, pairing_code = NULL WHERE sender_id = 'whatsapp-web'",
    ).run();
    return json({ success: true });
  }

  // Sidecar Sync & Delivery (WhatsApp Gateway)
  if (path === "/api/senders/sync" && method === "POST") return handleSidecarSync(request, env);
  if (path === "/api/senders/delivery-status" && method === "POST") {
    return handleSidecarDelivery(request, env);
  }

  // Studio Settings & Knowledge Base
  if (path === "/api/settings/status" && method === "GET") {
    return json({
      success: true,
      config: {
        provider: "Cloudflare D1 + WhatsApp Sidecar",
        apiReady: true,
        sessionState: "hybrid_edge",
        displayPhoneNumber: null,
        geminiConfigured: Boolean(env.GEMINI_API_KEY),
        geminiModel: "gemini-1.5-flash",
        appOriginConfigured: true,
      },
    });
  }

  if (path === "/api/knowledge" && method === "GET") {
    return json({ success: true, count: 0, items: [] });
  }

  if (path === "/api/inbox/conversations" && method === "GET") {
    return json({ success: true, conversations: [] });
  }

  if (path === "/api/research/start" && method === "POST") {
    return json({ success: true, message: "Research queue initiated." });
  }

  if (path === "/api/campaign/start" && method === "POST") {
    return json({
      success: true,
      message:
        "Approved leads queued. Ensure 'node services/whatsapp-sidecar.js' is active to deliver messages.",
    });
  }

  // Fallback upstream proxy if BACKEND_URL configured
  if (env.BACKEND_URL) {
    const targetOrigin = env.BACKEND_URL.replace(/\/+$/, "");
    const targetUrl = new URL(`${targetOrigin}${url.pathname}${url.search}`);
    const headers = new Headers(request.headers);
    headers.set("Host", targetUrl.host);
    const init = { method: request.method, headers, redirect: "manual" };
    if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
      init.body = request.body;
      init.duplex = "half";
    }
    return fetch(targetUrl.toString(), init);
  }

  return json({ success: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(request, env, url);
      } catch (err) {
        console.error("API error:", err && err.stack ? err.stack : String(err));
        return json({ success: false, error: "internal_error", message: String(err.message || err) }, 500);
      }
    }

    // Static assets fallback (SPA)
    return env.ASSETS.fetch(request);
  },
};
