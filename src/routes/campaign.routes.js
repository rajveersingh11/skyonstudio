/**
 * src/routes/campaign.routes.js - Outreach Campaign Routes
 */
const express = require('express');
const CampaignService = require('../services/CampaignService');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

router.post('/campaign/start', requireRole('admin'), async (req, res) => {
  try {
    const { senderId = 'default', limit = 10, dailyCap = 30, minDelay = 45, maxDelay = 90, sector = null, campaignId = null } = req.body || {};

    if (CampaignService.isBusy()) {
      return res.status(409).json({ success: false, error: 'A campaign dispatch is already currently running.' });
    }

    const result = await CampaignService.runCampaign({
      senderId,
      limit,
      dailyCap,
      minDelay,
      maxDelay,
      sector,
      campaignId,
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/campaign/stop', requireRole('admin'), (req, res) => {
  try {
    CampaignService.stop();
    res.json({ success: true, message: 'Campaign paused/stopped.' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
