/**
 * src/db/repositories/LeadRepository.js - Data Access Layer for Leads Table
 */
const db = require('../connection');

const stmtUpsert = db.prepare(`
INSERT INTO leads (
    campaign_id, raw_name, business_name, phone, display_phone, sector, category,
    city, locality, address, rating, reviews_count, website, maps_url,
    brand_persona, specialties_found, research_notes, custom_message, research_source, researched_at,
    status, sent_at, sender_id, whatsapp_opt_in, whatsapp_opt_in_at, whatsapp_opt_in_source, updated_at
) VALUES (
    ?, ?, ?, ?, ?, ?, ?,
    ?, ?, ?, ?, ?, ?, ?,
    ?, ?, ?, ?, ?, ?,
    ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP
)
ON CONFLICT(phone) DO UPDATE SET
    raw_name = COALESCE(excluded.raw_name, leads.raw_name),
    business_name = COALESCE(excluded.business_name, leads.business_name),
    display_phone = COALESCE(excluded.display_phone, leads.display_phone),
    sector = CASE WHEN leads.sector = 'general' THEN excluded.sector ELSE leads.sector END,
    category = COALESCE(excluded.category, leads.category),
    city = COALESCE(excluded.city, leads.city),
    locality = COALESCE(excluded.locality, leads.locality),
    address = COALESCE(excluded.address, leads.address),
    rating = COALESCE(excluded.rating, leads.rating),
    reviews_count = COALESCE(excluded.reviews_count, leads.reviews_count),
    website = COALESCE(excluded.website, leads.website),
    maps_url = COALESCE(excluded.maps_url, leads.maps_url),
    brand_persona = COALESCE(leads.brand_persona, excluded.brand_persona),
    specialties_found = COALESCE(leads.specialties_found, excluded.specialties_found),
    research_notes = COALESCE(leads.research_notes, excluded.research_notes),
    custom_message = COALESCE(leads.custom_message, excluded.custom_message),
    research_source = COALESCE(leads.research_source, excluded.research_source),
    researched_at = COALESCE(leads.researched_at, excluded.researched_at),
    status = CASE WHEN leads.status IN ('Sent', 'Sending') THEN leads.status ELSE excluded.status END,
    whatsapp_opt_in = CASE WHEN excluded.whatsapp_opt_in = 1 THEN 1 ELSE leads.whatsapp_opt_in END,
    whatsapp_opt_in_at = CASE WHEN excluded.whatsapp_opt_in = 1 THEN COALESCE(excluded.whatsapp_opt_in_at, CURRENT_TIMESTAMP) ELSE leads.whatsapp_opt_in_at END,
    whatsapp_opt_in_source = CASE WHEN excluded.whatsapp_opt_in = 1 THEN COALESCE(excluded.whatsapp_opt_in_source, 'csv_import') ELSE leads.whatsapp_opt_in_source END,
    updated_at = CURRENT_TIMESTAMP;
`);

const stmtUpdateResearch = db.prepare(`
UPDATE leads SET
    sector = CASE WHEN ? IS NOT NULL AND ? != '' THEN ? ELSE sector END,
    brand_persona = ?,
    specialties_found = ?,
    research_notes = ?,
    custom_message = ?,
    research_source = ?,
    researched_at = CURRENT_TIMESTAMP,
    updated_at = CURRENT_TIMESTAMP
WHERE id = ? AND status NOT IN ('Sent', 'Sending');
`);

const stmtUpdateCustomMessage = db.prepare(`
UPDATE leads SET
    custom_message = ?,
    status = 'Drafted',
    updated_at = CURRENT_TIMESTAMP
WHERE id = ? AND status NOT IN ('Sent', 'Sending');
`);

const stmtMarkSent = db.prepare(`
UPDATE leads SET
    status = 'Sent',
    sent_at = CURRENT_TIMESTAMP,
    sender_id = ?,
    updated_at = CURRENT_TIMESTAMP
WHERE id = ?;
`);

const stmtMarkFailed = db.prepare(`
UPDATE leads SET
    status = 'Failed',
    updated_at = CURRENT_TIMESTAMP
WHERE id = ?;
`);

class LeadRepository {
  static upsert(lead) {
    return stmtUpsert.run(
      lead.campaignId || null,
      lead.rawName || lead.businessName,
      lead.businessName,
      lead.phone,
      lead.displayPhone || lead.phone,
      lead.sector || 'general',
      lead.category || '',
      lead.city || 'Delhi NCR',
      lead.locality || '',
      lead.address || '',
      lead.rating || 5.0,
      lead.reviewsCount || 0,
      lead.website || '',
      lead.mapsUrl || '',
      lead.brandPersona || null,
      lead.specialtiesFound || null,
      lead.researchNotes || null,
      lead.customMessage || null,
      lead.researchSource || null,
      lead.researchedAt || null,
      lead.status || 'Pending',
      lead.sentAt || null,
      lead.senderId || null,
      lead.whatsappOptIn ? 1 : 0,
      lead.whatsappOptInAt || null,
      lead.whatsappOptInSource || null
    );
  }

  static findById(id) {
    return db.prepare('SELECT * FROM leads WHERE id = ?').get(id);
  }

  static findByPhone(phone) {
    return db.prepare('SELECT * FROM leads WHERE phone = ?').get(phone);
  }

  static findFiltered({ campaignId = null, sector = null, status = null, whatsappOptIn = null, filter = 'all', search = '', limit = 100, offset = 0 } = {}) {
    let whereClauses = [];
    let params = [];

    if (campaignId) {
      whereClauses.push('campaign_id = ?');
      params.push(campaignId);
    }
    if (sector && sector !== 'all') {
      whereClauses.push('sector = ?');
      params.push(sector);
    }
    if (status && status !== 'all') {
      whereClauses.push('status = ?');
      params.push(status);
    }
    if (whatsappOptIn !== null) {
      whereClauses.push('whatsapp_opt_in = ?');
      params.push(whatsappOptIn ? 1 : 0);
    }
    if (filter === 'researched') {
      whereClauses.push("custom_message IS NOT NULL AND TRIM(custom_message) != ''");
    } else if (filter === 'needs_research') {
      whereClauses.push("(custom_message IS NULL OR TRIM(custom_message) = '')");
    } else if (filter === 'sent') {
      whereClauses.push("status = 'Sent'");
    } else if (filter === 'pending') {
      whereClauses.push("status = 'Pending'");
    } else if (filter === 'duplicates') {
      whereClauses.push("status = 'Duplicate'");
    } else if (filter === 'sendable') {
      whereClauses.push("status = 'Approved' AND whatsapp_opt_in = 1 AND custom_message IS NOT NULL AND TRIM(custom_message) != ''");
    }

    if (search && search.trim()) {
      const s = `%${search.trim().toLowerCase()}%`;
      whereClauses.push('(LOWER(business_name) LIKE ? OR LOWER(phone) LIKE ? OR LOWER(address) LIKE ? OR LOWER(locality) LIKE ? OR LOWER(brand_persona) LIKE ?)');
      params.push(s, s, s, s, s);
    }

    const whereStr = whereClauses.length > 0 ? 'WHERE ' + whereClauses.join(' AND ') : '';
    const total = db.prepare(`SELECT COUNT(*) as count FROM leads ${whereStr};`).get(...params).count;
    const rows = db.prepare(`SELECT * FROM leads ${whereStr} ORDER BY id ASC LIMIT ? OFFSET ?;`).all(...params, limit, offset);

    return { rows, total, limit, offset };
  }

  static getMetrics(campaignId = null) {
    const cFilter = campaignId ? 'WHERE campaign_id = ' + parseInt(campaignId, 10) : '';
    const total = db.prepare(`SELECT COUNT(*) as count FROM leads ${cFilter}`).get().count;
    const researched = db.prepare(`SELECT COUNT(*) as count FROM leads ${cFilter ? cFilter + ' AND' : 'WHERE'} custom_message IS NOT NULL AND TRIM(custom_message) != ''`).get().count;
    const pending = db.prepare(`SELECT COUNT(*) as count FROM leads ${cFilter ? cFilter + ' AND' : 'WHERE'} status = 'Pending'`).get().count;
    const sent = db.prepare(`SELECT COUNT(*) as count FROM leads ${cFilter ? cFilter + ' AND' : 'WHERE'} status = 'Sent'`).get().count;
    const duplicates = db.prepare(`SELECT COUNT(*) as count FROM leads ${cFilter ? cFilter + ' AND' : 'WHERE'} status = 'Duplicate'`).get().count;
    const failed = db.prepare(`SELECT COUNT(*) as count FROM leads ${cFilter ? cFilter + ' AND' : 'WHERE'} status = 'Failed'`).get().count;
    const drafted = db.prepare(`SELECT COUNT(*) as count FROM leads ${cFilter ? cFilter + ' AND' : 'WHERE'} custom_message IS NOT NULL AND TRIM(custom_message) != ''`).get().count;
    const approved = db.prepare(`SELECT COUNT(*) as count FROM leads ${cFilter ? cFilter + ' AND' : 'WHERE'} status = 'Approved'`).get().count;
    const sentToday = db.prepare(`SELECT COUNT(*) as count FROM leads ${cFilter ? cFilter + ' AND' : 'WHERE'} sent_at IS NOT NULL AND date(sent_at, '+5 hours', '+30 minutes') = date('now', '+5 hours', '+30 minutes')`).get().count;
    const replied = db.prepare(`
      SELECT COUNT(DISTINCT c.lead_id) AS count
      FROM conversations c
      JOIN messages m ON m.conversation_id = c.id
      WHERE c.lead_id IS NOT NULL AND m.direction = 'inbound'
    `).get().count;
    const industryBreakdown = db.prepare(`
      SELECT sector, COUNT(*) AS count
      FROM leads ${cFilter}
      GROUP BY sector
      ORDER BY count DESC
    `).all();

    return {
      total,
      researched,
      drafted,
      approved,
      researchedPercent: total > 0 ? Math.round((researched / total) * 100) : 0,
      pending,
      sent,
      sent_today: sentToday,
      replied,
      duplicates,
      failed,
      industry_breakdown: industryBreakdown,
    };
  }

  static updateResearch(id, result) {
    const verifiedSector = result.detected_sector && ['clinic', 'realestate', 'jewellery', 'salon_spa', 'fitness', 'general'].includes(result.detected_sector.toLowerCase())
      ? result.detected_sector.toLowerCase()
      : null;

    return stmtUpdateResearch.run(
      verifiedSector,
      verifiedSector,
      result.brand_persona || '',
      result.specialties_found || '',
      result.research_summary || result.research_notes || '',
      result.custom_message || '',
      result.source || 'chrome_browser_ai',
      id
    );
  }

  static updateSector(id, sector) {
    return db.prepare('UPDATE leads SET sector = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(sector, id);
  }

  static setWhatsAppOptIn(id, optedIn, source = 'manual_attestation') {
    return db.prepare(`
      UPDATE leads
      SET whatsapp_opt_in = ?,
          whatsapp_opt_in_at = CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE NULL END,
          whatsapp_opt_in_source = CASE WHEN ? = 1 THEN ? ELSE NULL END,
          status = CASE WHEN ? = 0 AND status = 'Approved' THEN 'Pending' ELSE status END,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      optedIn ? 1 : 0,
      optedIn ? 1 : 0,
      optedIn ? 1 : 0,
      source,
      optedIn ? 1 : 0,
      id
    );
  }

  static approve(id) {
    return db.prepare(`
      UPDATE leads
      SET status = 'Approved', updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
        AND whatsapp_opt_in = 1
        AND custom_message IS NOT NULL
        AND TRIM(custom_message) != ''
        AND status IN ('Pending', 'Drafted', 'Failed')
    `).run(id);
  }

  static updateCustomMessage(id, message) {
    return stmtUpdateCustomMessage.run(message, id);
  }

  static markSent(id, senderId) {
    return stmtMarkSent.run(senderId, id);
  }

  static markSending(id) {
    return db.prepare(`
      UPDATE leads
      SET status = 'Sending', updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
        AND status = 'Approved'
        AND whatsapp_opt_in = 1
        AND custom_message IS NOT NULL
        AND TRIM(custom_message) != ''
    `).run(id);
  }

  static markFailed(id) {
    return stmtMarkFailed.run(id);
  }
}

module.exports = LeadRepository;
