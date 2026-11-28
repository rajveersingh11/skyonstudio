const express = require('express');
const WhatsAppService = require('../services/WhatsAppService');
const DispatchLogRepository = require('../db/repositories/DispatchLogRepository');
const CampaignService = require('../services/CampaignService');
const { requireRole, requireSameOrigin } = require('../middleware/auth');

const router = express.Router();

router.get('/senders', (req, res) => {
  const senders = WhatsAppService.getAllSenders();
  res.json({ success: true, senders });
});

router.get('/senders/status', (req, res) => {
  const sender = WhatsAppService.getSender(req.query.senderId);
  if (!sender) return res.status(404).json({ success: false, error: 'Sender not found.' });
  res.json({
    success: true,
    senderId: sender.senderId,
    provider: sender.provider,
    status: sender.status,
    sentToday: DispatchLogRepository.getSentToday(sender.number),
  });
});

router.get('/settings/status', requireRole('admin'), (req, res) => {
  res.json({ success: true, settings: WhatsAppService.getConfigurationStatus() });
});

router.get('/senders/session', requireRole('admin'), (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, session: WhatsAppService.getSessionStatus() });
});

router.post('/senders/session/start', requireSameOrigin, requireRole('admin'), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const { mode, phoneNumber } = req.body || {};
  if (!['qr', 'phone'].includes(mode)) {
    return res.status(400).json({ success: false, error: 'Choose QR or phone-number pairing.' });
  }
  if (mode === 'phone' && !/^\+?\d[\d\s()-]{8,18}$/.test(String(phoneNumber || ''))) {
    return res.status(400).json({ success: false, error: 'Enter a valid phone number with country code.' });
  }
  try {
    const session = await WhatsAppService.startSession({ mode, phoneNumber });
    res.status(202).json({ success: true, session });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.post('/senders/session/stop', requireSameOrigin, requireRole('admin'), async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (CampaignService.isBusy()) {
    return res.status(409).json({
      success: false,
      error: 'Pause the active campaign before stopping the WhatsApp session.',
    });
  }
  try {
    await WhatsAppService.stopSession();
    res.json({ success: true, session: WhatsAppService.getSessionStatus() });
  } catch (err) {
    res.status(502).json({ success: false, error: err.message });
  }
});

router.post('/senders/test-send', requireSameOrigin, requireRole('admin'), async (req, res) => {
  try {
    const { testNumber, customMessage } = req.body || {};
    if (!testNumber || !/^\+?\d{10,15}$/.test(String(testNumber).replace(/[\s()-]/g, ''))) {
      return res.status(400).json({ success: false, error: 'A valid destination number is required.' });
    }
    const providerMessageId = await WhatsAppService.sendTestMessage(testNumber, customMessage);
    res.json({ success: true, target: String(testNumber).replace(/\D/g, ''), providerMessageId });
  } catch (err) {
    res.status(err.deliveryAmbiguous ? 502 : 400).json({
      success: false,
      error: err.message,
      deliveryAmbiguous: Boolean(err.deliveryAmbiguous),
    });
  }
});

module.exports = router;
