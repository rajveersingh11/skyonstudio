/**
 * src/routes/knowledge.routes.js - RAG Knowledge Base Management Routes
 */
const express = require('express');
const RagService = require('../services/RagService');
const KnowledgeRepository = require('../db/repositories/KnowledgeRepository');

const router = express.Router();

router.get('/knowledge', (req, res) => {
  try {
    const { sector } = req.query;
    const items = RagService.getAllKnowledge(sector);
    const count = KnowledgeRepository.count();
    res.json({ success: true, count, items });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/knowledge/search', (req, res) => {
  try {
    const { q, sector = 'clinic' } = req.query;
    if (!q) {
      return res.status(400).json({ success: false, error: 'Query parameter q is required.' });
    }
    const result = RagService.retrieveRelevantProof({
      sector,
      queryText: q,
    });
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/knowledge', (req, res) => {
  try {
    const { title, sector = 'clinic', category = 'case_study', tags = '', summary, metrics, content } = req.body;
    if (!title || !summary || !content) {
      return res.status(400).json({ success: false, error: 'title, summary, and content are required.' });
    }

    const id = RagService.addDocument({
      title,
      sector,
      category,
      tags,
      summary,
      metrics,
      content,
    });

    res.json({ success: true, id, message: `Knowledge document "${title}" added to SQLite FTS5 index.` });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
