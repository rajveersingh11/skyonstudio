/**
 * src/db/repositories/DispatchLogRepository.js - Data Access Layer for Outreach Audit Logs
 */
const db = require('../connection');

const stmtInsert = db.prepare(`
INSERT INTO dispatch_logs (lead_id, sender_id, phone, business_name, message_content, status, error_message)
VALUES (?, ?, ?, ?, ?, ?, ?);
`);

class DispatchLogRepository {
  static log({ leadId, senderId, phone, businessName, messageContent, status, error = null }) {
    return stmtInsert.run(leadId, senderId, phone, businessName, messageContent, status, error);
  }

  static getRecent(limit = 100) {
    return db.prepare('SELECT * FROM dispatch_logs ORDER BY id DESC LIMIT ?').all(limit);
  }

  static getByLeadId(leadId) {
    return db.prepare('SELECT * FROM dispatch_logs WHERE lead_id = ? ORDER BY id DESC').all(leadId);
  }

  static getSentToday(senderId) {
    return db.prepare(`
      SELECT COUNT(*) AS count
      FROM dispatch_logs
      WHERE sender_id = ?
        AND status = 'sent'
        AND date(sent_at, '+5 hours', '+30 minutes') = date('now', '+5 hours', '+30 minutes')
    `).get(senderId).count;
  }
}

module.exports = DispatchLogRepository;
