/**
 * src/routes/research.routes.js - AI & Web Research Routes
 */
const express = require('express');
const ResearchService = require('../services/ResearchService');
const env = require('../config/env');

const router = express.Router();

router.post('/research/start', async (req, res) => {
  try {
    const { limit = 10, force = false, engine = 'chrome', visible = false, sector = null, campaignId = null } = req.body;

    if (engine === 'gemini_grounding' && !env.GEMINI_API_KEY) {
      return res.status(400).json({
        success: false,
        error: 'GEMINI_API_KEY is not configured in .env. Required for Gemini Search Grounding.',
      });
    }

    if (ResearchService.isBusy()) {
      return res.status(409).json({ success: false, error: 'A research task is already running.' });
    }

    const result = await ResearchService.runBatch({
      limit,
      force,
      engine,
      visible,
      sector,
      campaignId,
    });

    res.json(result);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/research/stop', (req, res) => {
  try {
    ResearchService.stop();
    res.json({ success: true, message: 'Research batch stopped.' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
