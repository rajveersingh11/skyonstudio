/**
 * skyonstudio — email/password auth API
 *
 * Routes:
 *   GET  /api/health          -> { ok: true }
 *   POST /api/auth/register   -> { user }            (201)
 *   POST /api/auth/login      -> { user } + cookie   (200)
 *   POST /api/auth/logout     -> { ok: true }        (200)
 *   GET  /api/auth/me         -> { user }            (200) | 401
 *
 * Everything not under /api/ is handed to the static assets binding, so the
 * SPA keeps working exactly as it does today.
 *
 * Bindings required:
 *   DB     D1 database (see schema.sql)
 *   ASSETS static assets binding
 *   SIGNUP_CODE  (optional secret) — when set, /api/auth/register requires
 *                { "code": "<value>" }. Leave unset to allow open signups.
 */

const ITERATIONS = 100000; // PBKDF2-SHA256 rounds. Lower this if you hit CPU limits.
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

/** Returns "pbkdf2$sha256$<iterations>$<saltB64>$<hashB64>" */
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

function publicUser(row) {
  return { id: row.id, email: row.email, created_at: row.created_at };
}

/* ------------------------------------------------------------------- auth */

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

/* --------------------------------------------------------------- handlers */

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

  // Always run a hash so a missing user and a wrong password take similar time.
  const ok = row
    ? await verifyPassword(password, row.password_hash)
    : (await hashPassword(password), false);

  if (!row || !ok) {
    return json({ error: "invalid_credentials" }, 401);
  }

  const token = await createSession(env, row.id);
  return json(
    { user: publicUser(row) },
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
  if (!user) return json({ error: "unauthenticated" }, 401);
  return json({ user: publicUser(user) });
}

/* ----------------------------------------------------------------- router */

async function proxyToBackend(request, env, url) {
  if (!env.BACKEND_URL) {
    return json(
      {
        success: false,
        error: "backend_not_configured",
        message:
          "Backend server URL not configured. Set the BACKEND_URL variable or secret in Cloudflare (e.g. your Cloudflare Tunnel hostname) to proxy CSV upload, leads, and WhatsApp operations.",
      },
      503,
    );
  }

  const targetOrigin = env.BACKEND_URL.replace(/\/+$/, "");
  const targetUrl = new URL(`${targetOrigin}${url.pathname}${url.search}`);

  const headers = new Headers(request.headers);
  headers.set("Host", targetUrl.host);
  headers.set("X-Forwarded-Host", url.host);
  headers.set("X-Forwarded-Proto", url.protocol.replace(":", ""));

  const init = {
    method: request.method,
    headers,
    redirect: "manual",
  };

  const method = request.method.toUpperCase();
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    init.body = request.body;
    init.duplex = "half";
  }

  try {
    const upstreamResponse = await fetch(targetUrl.toString(), init);
    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: upstreamResponse.headers,
    });
  } catch (err) {
    console.error("Backend proxy error:", err);
    return json(
      {
        success: false,
        error: "backend_unavailable",
        message: `Failed to reach backend at ${targetOrigin}: ${err.message}`,
      },
      502,
    );
  }
}

async function handleApi(request, env, url) {
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();

  if (path === "/api/health") {
    return json({ ok: true });
  }

  if (path === "/api/auth/register") {
    if (method !== "POST") return json({ error: "method_not_allowed" }, 405);
    return handleRegister(request, env);
  }

  if (path === "/api/auth/login") {
    if (method !== "POST") return json({ error: "method_not_allowed" }, 405);
    return handleLogin(request, env);
  }

  if (path === "/api/auth/logout") {
    if (method !== "POST") return json({ error: "method_not_allowed" }, 405);
    return handleLogout(request, env);
  }

  if (path === "/api/auth/me") {
    if (method !== "GET") return json({ error: "method_not_allowed" }, 405);
    return handleMe(request, env);
  }

  return proxyToBackend(request, env, url);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 1. Health check
    if (url.pathname === "/api/health") {
      return json({ ok: true });
    }

    // 2. Edge Auth routes (D1)
    if (url.pathname.startsWith("/api/auth/")) {
      try {
        return await handleApi(request, env, url);
      } catch (err) {
        console.error("api error", err && err.stack ? err.stack : String(err));
        return json({ error: "internal_error" }, 500);
      }
    }

    // 3. All other backend API & SSE routes
    if (url.pathname === "/api" || url.pathname.startsWith("/api/") || url.pathname.startsWith("/events")) {
      return await proxyToBackend(request, env, url);
    }

    // 4. Static assets (SPA)
    return env.ASSETS.fetch(request);
  },
};
