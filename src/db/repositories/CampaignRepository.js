/**
 * src/db/repositories/CampaignRepository.js - Data Access Layer for Campaigns Table
 */
const db = require('../connection');

class CampaignRepository {
  static create(name, filename, sector = 'general', totalLeads = 0) {
    const res = db.prepare('INSERT INTO campaigns (name, filename, sector, total_leads) VALUES (?, ?, ?, ?)').run(name, filename, sector, totalLeads);
    return Number(res.lastInsertRowid);
  }

  static findByFilename(filename) {
    return db.prepare('SELECT * FROM campaigns WHERE filename = ?').get(filename);
  }

  static findById(id) {
    return db.prepare('SELECT * FROM campaigns WHERE id = ?').get(id);
  }

  static findAll() {
    return db.prepare('SELECT * FROM campaigns ORDER BY id DESC').all();
  }

  static updateTotalLeads(id) {
    db.prepare('UPDATE campaigns SET total_leads = (SELECT COUNT(*) FROM leads WHERE campaign_id = ?) WHERE id = ?').run(id, id);
  }
}

module.exports = CampaignRepository;
