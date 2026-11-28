/**
 * src/routes/leads.routes.js - Lead & CSV Management Routes
 */
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const env = require('../config/env');
const LeadService = require('../services/LeadService');

const router = express.Router();

if (!fs.existsSync(env.UPLOADS_DIR)) {
  fs.mkdirSync(env.UPLOADS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, env.UPLOADS_DIR),
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, safeName);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.originalname.toLowerCase().endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'));
    }
  },
});

router.get('/leads', (req, res) => {
  try {
    const { campaignId, sector, status, filter = 'all', search = '', limit = 100, offset = 0 } = req.query;
    const result = LeadService.getLeads({
      campaignId: campaignId ? parseInt(campaignId, 10) : null,
      sector,
      status,
      filter,
      search,
      limit: parseInt(limit, 10),
      offset: parseInt(offset, 10),
    });
    const stats = LeadService.getMetrics(campaignId ? parseInt(campaignId, 10) : null);
    res.json({ success: true, ...result, stats });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/stats', (req, res) => {
  try {
    const stats = LeadService.getMetrics();
    res.json({ success: true, stats });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/csvs', (req, res) => {
  try {
    const csvs = LeadService.listCsvFiles();
    res.json({ success: true, csvs });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/csv/upload', upload.single('csvFile'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No CSV file uploaded' });
    }
    const uploadedPath = req.file.path;
    const filename = req.file.filename;

    const ingestResult = LeadService.ingestCsv(uploadedPath);
    const stats = LeadService.getMetrics();

    res.json({
      success: true,
      filename,
      stats,
      rowsCount: ingestResult.total,
      imported: ingestResult.imported,
      duplicates: ingestResult.duplicates,
      invalid: ingestResult.invalid,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/csv/load', (req, res) => {
  try {
    const filename = req.query.file;
    const allFiles = LeadService.listCsvFiles();
    const match = allFiles.find(f => f.filename === filename);

    if (!match) {
      return res.status(404).json({ success: false, error: `CSV file not found: ${filename}` });
    }

    const { rows } = LeadService.getLeads({ limit: 10000 });
    const stats = LeadService.getMetrics();

    // Attach UI helper fields for backward compatibility
    const uiRows = rows.map(r => ({
      ...r,
      'Business Name': r.business_name,
      'Phone Number': r.display_phone || r.phone,
      'Area / Locality': r.locality,
      'Address': r.address,
      'Rating': r.rating,
      'Reviews Count': r.reviews_count,
      'Brand_Persona': r.brand_persona || '',
      'Specialties_Found': r.specialties_found || '',
      'Research_Notes': r.research_notes || '',
      'Custom_Message': r.custom_message || '',
      'Status': r.status,
      'Sector': r.sector || 'general',
      _businessName: r.business_name,
      _phone: r.phone,
      _displayPhone: r.display_phone || r.phone,
      _category: r.category,
      _address: r.address,
      _rating: r.rating,
      _reviews: r.reviews_count,
      _sector: r.sector,
      _previewMessage: r.custom_message,
    }));

    res.json({ success: true, filename, filePath: match.fullPath, stats, rows: uiRows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/leads/:id/sector', (req, res) => {
  try {
    const leadId = Number(req.params.id);
    const { sector } = req.body;
    const allowedSectors = ['clinic', 'realestate', 'jewellery', 'salon_spa', 'fitness', 'general'];
    if (!Number.isInteger(leadId) || leadId <= 0 || !allowedSectors.includes(sector)) {
      return res.status(400).json({ success: false, error: 'A valid lead ID and sector are required.' });
    }

    const result = LeadService.updateSector(leadId, sector);
    if (!result.changes) return res.status(404).json({ success: false, error: 'Lead not found.' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/leads/:id/consent', (req, res) => {
  try {
    const leadId = Number(req.params.id);
    const { optedIn, source = 'manual_attestation' } = req.body;
    if (!Number.isInteger(leadId) || leadId <= 0 || typeof optedIn !== 'boolean' ||
        !['manual_attestation', 'csv_import'].includes(source)) {
      return res.status(400).json({ success: false, error: 'A valid lead ID, boolean optedIn value, and supported source are required.' });
    }

    const result = LeadService.setWhatsAppOptIn(leadId, optedIn, source);
    if (!result.changes) return res.status(404).json({ success: false, error: 'Lead not found.' });
    res.json({ success: true, optedIn });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/leads/:id/approve', (req, res) => {
  try {
    const leadId = Number(req.params.id);
    if (!Number.isInteger(leadId) || leadId <= 0) {
      return res.status(400).json({ success: false, error: 'A valid lead ID is required.' });
    }

    const result = LeadService.approve(leadId);
    if (!result.changes) {
      return res.status(409).json({
        success: false,
        error: 'Lead must have documented WhatsApp opt-in and a saved message before approval.',
      });
    }
    res.json({ success: true, status: 'Approved' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/csv/update-row', (req, res) => {
  try {
    const { leadId, rowIndex, customMessage } = req.body;
    let targetId = leadId;

    if (!targetId && rowIndex !== undefined) {
      const { rows } = LeadService.getLeads({ limit: 1, offset: parseInt(rowIndex, 10) });
      if (rows && rows[0]) targetId = rows[0].id;
    }

    if (targetId && customMessage !== undefined) {
      const result = LeadService.updateMessage(targetId, customMessage);
      if (!result.changes) {
        const existing = LeadService.getLeadById(Number(targetId));
        if (!existing) return res.status(404).json({ success: false, error: 'Lead not found.' });
        return res.status(409).json({ success: false, error: 'Messages for sent or currently-sending leads cannot be edited.' });
      }
    } else {
      return res.status(400).json({ success: false, error: 'A valid lead ID and customMessage are required.' });
    }

    const stats = LeadService.getMetrics();
    res.json({ success: true, stats });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/csv/export', (req, res) => {
  try {
    const { sector, status, filter = 'all' } = req.query;
    const csvContent = LeadService.exportCsv({ sector, status, filter });
    const filename = `SKYON_Leads_Export_${filter}_${new Date().toISOString().slice(0, 10)}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvContent);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
