const express = require('express');
const InboxRepository = require('../db/repositories/InboxRepository');
const WhatsAppService = require('../services/WhatsAppService');
const eventBus = require('../utils/eventBus');
const { requireRole, requireSameOrigin } = require('../middleware/auth');

const router = express.Router();
const CUSTOMER_SERVICE_WINDOW_MS = 24 * 60 * 60 * 1000;

router.get('/inbox/conversations', (req, res) => {
  res.json({ success: true, conversations: InboxRepository.getConversations() });
});

router.get('/inbox/conversations/:id/messages', (req, res) => {
  const conversationId = Number(req.params.id);
  if (!Number.isInteger(conversationId) || conversationId <= 0) {
    return res.status(400).json({ success: false, error: 'A valid conversation ID is required.' });
  }
  const conversation = InboxRepository.getConversation(conversationId);
  if (!conversation) return res.status(404).json({ success: false, error: 'Conversation not found.' });
  InboxRepository.markConversationRead(conversationId);
  res.json({
    success: true,
    conversation,
    messages: InboxRepository.getMessages(conversationId),
  });
});

router.post('/inbox/conversations/:id/messages', requireSameOrigin, async (req, res) => {
  const conversationId = Number(req.params.id);
  const requestBody = req.body || {};
  const body = typeof requestBody.body === 'string' ? requestBody.body.trim() : '';
  const clientMessageId = String(requestBody.clientMessageId || '');
  if (!Number.isInteger(conversationId) || conversationId <= 0 ||
      !body || body.length > 4096 ||
      !/^[a-zA-Z0-9-]{16,64}$/.test(clientMessageId)) {
    return res.status(400).json({
      success: false,
      error: 'A valid conversation, non-empty message (up to 4096 characters), and client message ID are required.',
    });
  }

  const conversation = InboxRepository.getConversation(conversationId);
  if (!conversation) return res.status(404).json({ success: false, error: 'Conversation not found.' });
  const existing = InboxRepository.getOutboundByClientMessageId(clientMessageId);
  if (existing) {
    return res.status(200).json({ success: true, messageId: existing.id, status: existing.status, duplicate: true });
  }
  if (InboxRepository.hasPendingOutbound(conversationId)) {
    return res.status(409).json({
      success: false,
      error: 'A previous reply has an uncertain delivery status. Check the conversation before sending another message.',
    });
  }
  const lastInboundAt = InboxRepository.getLastInboundAt(conversationId);
  if (!lastInboundAt || Date.now() - new Date(lastInboundAt).getTime() > CUSTOMER_SERVICE_WINDOW_MS) {
    return res.status(409).json({
      success: false,
      error: 'The 24-hour reply window has expired. Wait for a new inbound message before replying.',
    });
  }

  const pending = InboxRepository.createPendingOutbound({
    conversationId,
    clientMessageId,
    userId: req.auth.user.id,
    body,
  });
  if (pending.error) return res.status(404).json({ success: false, error: pending.error });
  try {
    const providerMessageId = await WhatsAppService.sendTextReply(conversation.phone, body);
    if (!providerMessageId) throw new Error('WhatsApp accepted the request without returning a message ID.');
    InboxRepository.updateOutboundMessage(pending.id, { providerMessageId, status: 'sent' });
    eventBus.emit('inbox:update', { conversationId });
    res.status(201).json({ success: true, messageId: pending.id, providerMessageId, status: 'sent' });
  } catch (err) {
    const status = err.deliveryAmbiguous ? 'uncertain' : 'failed';
    InboxRepository.updateOutboundMessage(pending.id, { status });
    const db = require('../db/connection');
    db.prepare('UPDATE messages SET error_message = ? WHERE id = ?').run(err.message, pending.id);
    eventBus.emit('inbox:update', { conversationId });
    res.status(502).json({
      success: false,
      error: err.message,
      messageId: pending.id,
      deliveryAmbiguous: Boolean(err.deliveryAmbiguous),
    });
  }
});

router.delete('/inbox/conversations/:id', requireSameOrigin, requireRole('admin'), (req, res) => {
  const conversationId = Number(req.params.id);
  if (!Number.isInteger(conversationId) || conversationId <= 0) {
    return res.status(400).json({ success: false, error: 'A valid conversation ID is required.' });
  }
  const changes = InboxRepository.deleteConversation(conversationId);
  if (!changes) return res.status(404).json({ success: false, error: 'Conversation not found.' });
  eventBus.emit('inbox:update', { conversationId });
  res.json({ success: true });
});

module.exports = router;
