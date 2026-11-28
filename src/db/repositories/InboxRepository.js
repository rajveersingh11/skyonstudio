const db = require('../connection');

function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

class InboxRepository {
  static findOrCreateConversation({ contactWaId, contactName, phoneNumberId, timestamp }) {
    const phone = normalizePhone(contactWaId);
    const lead = db.prepare(`
      SELECT id FROM leads
      WHERE REPLACE(REPLACE(REPLACE(phone, '+', ''), ' ', ''), '-', '') = ?
      LIMIT 1
    `).get(phone);

    db.prepare(`
      INSERT INTO conversations
        (contact_wa_id, contact_name, phone_number_id, lead_id, last_message_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(phone_number_id, contact_wa_id) DO UPDATE SET
        contact_name = COALESCE(excluded.contact_name, conversations.contact_name),
        lead_id = COALESCE(excluded.lead_id, conversations.lead_id),
        last_message_at = CASE
          WHEN julianday(excluded.last_message_at) > julianday(conversations.last_message_at)
          THEN excluded.last_message_at ELSE conversations.last_message_at END,
        updated_at = CURRENT_TIMESTAMP
    `).run(contactWaId, contactName || null, phoneNumberId, lead ? lead.id : null, timestamp);

    return db.prepare(`
      SELECT id FROM conversations WHERE phone_number_id = ? AND contact_wa_id = ?
    `).get(phoneNumberId, contactWaId).id;
  }

  static saveInboundMessage({ providerMessageId, contactWaId, contactName, phoneNumberId, timestamp, type, body }) {
    const existing = db.prepare('SELECT id FROM messages WHERE provider_message_id = ?').get(providerMessageId);
    if (existing) return { id: existing.id, duplicate: true };

    const conversationId = this.findOrCreateConversation({
      contactWaId,
      contactName,
      phoneNumberId,
      timestamp,
    });
    const result = db.prepare(`
      INSERT INTO messages
        (conversation_id, provider_message_id, direction, status, message_type, body, sent_at)
      VALUES (?, ?, 'inbound', 'received', ?, ?, ?)
    `).run(conversationId, providerMessageId, type || 'unknown', body || '', timestamp);
    db.prepare(`
      UPDATE conversations
      SET unread_count = unread_count + 1, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(conversationId);
    return { id: Number(result.lastInsertRowid), conversationId, duplicate: false };
  }

  static getConversations() {
    return db.prepare(`
      SELECT c.id, c.contact_wa_id AS phone,
             COALESCE(c.contact_name, l.business_name, c.contact_wa_id) AS business_name,
             c.phone_number_id, c.lead_id, c.last_message_at AS last_message_time,
             c.unread_count,
             COALESCE(l.sector, 'general') AS sector,
             (SELECT m.body FROM messages m
              WHERE m.conversation_id = c.id ORDER BY m.sent_at DESC, m.id DESC LIMIT 1) AS last_message
      FROM conversations c
      LEFT JOIN leads l ON l.id = c.lead_id
      ORDER BY c.last_message_at DESC, c.id DESC
    `).all();
  }

  static getConversation(conversationId) {
    return db.prepare(`
      SELECT c.id, c.contact_wa_id AS phone,
             COALESCE(c.contact_name, l.business_name, c.contact_wa_id) AS business_name,
             c.phone_number_id, c.lead_id, c.last_message_at AS last_message_time,
             c.unread_count,
             COALESCE(l.sector, 'general') AS sector,
             l.business_name AS lead_business_name
      FROM conversations c
      LEFT JOIN leads l ON l.id = c.lead_id
      WHERE c.id = ?
    `).get(conversationId) || null;
  }

  static getMessages(conversationId, limit = 100) {
    return db.prepare(`
      SELECT id, provider_message_id AS providerMessageId,
             direction AS sender, status, message_type AS messageType,
             body AS text, error_message AS errorMessage, sent_at AS timestamp
      FROM messages
      WHERE conversation_id = ?
      ORDER BY sent_at DESC, id DESC
      LIMIT ?
    `).all(conversationId, limit).reverse();
  }

  static getLastInboundAt(conversationId) {
    const result = db.prepare(`
      SELECT sent_at FROM messages
      WHERE conversation_id = ? AND direction = 'inbound'
      ORDER BY sent_at DESC, id DESC LIMIT 1
    `).get(conversationId);
    return result ? result.sent_at : null;
  }

  static createPendingOutbound({ conversationId, clientMessageId, userId, body }) {
    const conversation = this.getConversation(conversationId);
    if (!conversation) return { error: 'Conversation not found.' };
    const existing = db.prepare(`
      SELECT id, status FROM messages WHERE client_message_id = ?
    `).get(clientMessageId);
    if (existing) return { id: existing.id, status: existing.status, duplicate: true };

    const now = new Date().toISOString();
    const result = db.prepare(`
      INSERT INTO messages
        (conversation_id, client_message_id, direction, status, message_type, body, sent_at, author_user_id)
      VALUES (?, ?, 'outbound', 'pending', 'text', ?, ?, ?)
    `).run(conversationId, clientMessageId, body, now, userId);
    db.prepare(`
      UPDATE conversations
      SET last_message_at = ?, unread_count = 0, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(now, conversationId);
    return { id: Number(result.lastInsertRowid), conversationId, status: 'pending', duplicate: false };
  }

  static getOutboundByClientMessageId(clientMessageId) {
    return db.prepare(`
      SELECT id, status FROM messages
      WHERE client_message_id = ? AND direction = 'outbound'
    `).get(clientMessageId) || null;
  }

  static hasPendingOutbound(conversationId) {
    return Boolean(db.prepare(`
      SELECT 1 FROM messages
      WHERE conversation_id = ? AND direction = 'outbound'
        AND status IN ('pending', 'uncertain')
      LIMIT 1
    `).get(conversationId));
  }

  static saveCampaignOutbound({ providerMessageId, targetPhone, phoneNumberId, body }) {
    const now = new Date().toISOString();
    const conversationId = this.findOrCreateConversation({
      contactWaId: normalizePhone(targetPhone),
      contactName: null,
      phoneNumberId,
      timestamp: now,
    });
    const result = db.prepare(`
      INSERT OR IGNORE INTO messages
        (conversation_id, provider_message_id, direction, status, message_type, body, sent_at)
      VALUES (?, ?, 'outbound', 'sent', 'text', ?, ?)
    `).run(conversationId, providerMessageId, body, now);
    if (result.changes) this.applyPendingProviderStatus(providerMessageId);
    return { conversationId, inserted: result.changes > 0 };
  }

  static updateOutboundMessage(messageId, { providerMessageId = null, status, body = undefined }) {
    const result = db.prepare(`
      UPDATE messages
      SET provider_message_id = COALESCE(?, provider_message_id),
          status = ?,
          body = COALESCE(?, body)
      WHERE id = ? AND direction = 'outbound'
    `).run(providerMessageId, status, body === undefined ? null : body, messageId);
    if (providerMessageId && result.changes) {
      this.applyPendingProviderStatus(providerMessageId);
    }
    return result.changes;
  }

  static updateProviderStatus(providerMessageId, status, errorMessage = null) {
    db.prepare(`
      INSERT INTO message_status_events (provider_message_id, status, error_message)
      VALUES (?, ?, ?)
      ON CONFLICT(provider_message_id, status) DO UPDATE SET
        error_message = COALESCE(excluded.error_message, message_status_events.error_message),
        received_at = CURRENT_TIMESTAMP
    `).run(providerMessageId, status, errorMessage);
    db.prepare("DELETE FROM message_status_events WHERE received_at < datetime('now', '-7 days')").run();
    return this.applyProviderStatus(providerMessageId, status, errorMessage);
  }

  static applyProviderStatus(providerMessageId, status, errorMessage) {
    const priority = { pending: 0, sent: 1, delivered: 2, read: 3, failed: 4 };
    const current = db.prepare(`
      SELECT status FROM messages
      WHERE provider_message_id = ? AND direction = 'outbound'
    `).get(providerMessageId);
    if (!current || (priority[status] || 0) < (priority[current.status] || 0)) return 0;
    return db.prepare(`
      UPDATE messages
      SET status = ?, error_message = COALESCE(?, error_message)
      WHERE provider_message_id = ? AND direction = 'outbound'
    `).run(status, errorMessage, providerMessageId).changes;
  }

  static applyPendingProviderStatus(providerMessageId) {
    const providerStatus = db.prepare(`
      SELECT status, error_message AS errorMessage
      FROM message_status_events
      WHERE provider_message_id = ?
      ORDER BY CASE status
        WHEN 'failed' THEN 4
        WHEN 'read' THEN 3
        WHEN 'delivered' THEN 2
        WHEN 'sent' THEN 1
        ELSE 0
      END DESC, received_at DESC
      LIMIT 1
    `).get(providerMessageId);
    if (providerStatus) {
      return this.applyProviderStatus(providerMessageId, providerStatus.status, providerStatus.errorMessage);
    }
    return 0;
  }

  static markConversationRead(conversationId) {
    db.prepare('UPDATE conversations SET unread_count = 0 WHERE id = ?').run(conversationId);
  }

  static deleteConversation(conversationId) {
    const providerIds = db.prepare(`
      SELECT provider_message_id FROM messages
      WHERE conversation_id = ? AND provider_message_id IS NOT NULL
    `).all(conversationId);
    for (const { provider_message_id: providerMessageId } of providerIds) {
      db.prepare('DELETE FROM message_status_events WHERE provider_message_id = ?').run(providerMessageId);
    }
    return db.prepare('DELETE FROM conversations WHERE id = ?').run(conversationId).changes;
  }
}

module.exports = InboxRepository;
