/**
 * src/services/LeadService.js - Lead & CSV Management Service
 */
const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');
const { stringify } = require('csv-stringify/sync');
const env = require('../config/env');
const LeadRepository = require('../db/repositories/LeadRepository');
const CampaignRepository = require('../db/repositories/CampaignRepository');
const {
  getBusinessName,
  getPhone,
  getDisplayPhone,
  getAddress,
  getCategory,
  getRating,
  getReviewsCount,
  getOutreachStatus,
  detectSector,
} = require('../utils/normalizer');
const eventBus = require('../utils/eventBus');

class LeadService {
  /**
   * Ingest a CSV into SQLite with deduplication and campaign tracking
   */
  static ingestCsv(filePath, campaignName = null, forceSector = null) {
    if (!fs.existsSync(filePath)) {
      throw new Error(`CSV file not found: ${filePath}`);
    }

    const filename = path.basename(filePath);
    const name = campaignName || filename.replace(/\.csv$/i, '').replace(/[_-]/g, ' ');
    const rawContent = fs.readFileSync(filePath, 'utf8');
    const rows = parse(rawContent, { columns: true, bom: true, skip_empty_lines: true });

    let campaign = CampaignRepository.findByFilename(filename);
    let campaignId;
    if (campaign) {
      campaignId = campaign.id;
    } else {
      const defaultSector = forceSector || (
        /dental|clinic|hospital|doctor/i.test(filename) ? 'clinic' :
        /real_estate|realtor/i.test(filename) ? 'realestate' :
        /jewel/i.test(filename) ? 'jewellery' : 'general'
      );
      campaignId = CampaignRepository.create(name, filename, defaultSector, rows.length);
    }

    let imported = 0;
    let duplicates = 0;
    let invalid = 0;
    const seenPhones = new Set();

    for (const r of rows) {
      const rawName = getBusinessName(r);
      const phone = getPhone(r);
      if (!rawName || !phone) {
        invalid++;
        continue;
      }

      if (seenPhones.has(phone)) duplicates++;
      seenPhones.add(phone);

      const requestedSector = String(r.Sector || r.Industry || '').toLowerCase();
      const allowedSectors = ['clinic', 'realestate', 'jewellery', 'salon_spa', 'fitness', 'general'];
      const sector = forceSector || (allowedSectors.includes(requestedSector) ? requestedSector : detectSector(r));
      const category = getCategory(r) || (sector === 'clinic' ? 'Dental Clinic' : 'Business');
      const address = getAddress(r) || '';
      const locality = r['Area / Locality'] || r.Locality || r.Area || '';
      const city = r.City || (address.includes('Noida') ? 'Noida' : address.includes('Gurgaon') || address.includes('Gurugram') ? 'Gurugram' : 'Delhi NCR');
      const rating = parseFloat(getRating(r)) || 5.0;
      const reviewsCount = parseInt(getReviewsCount(r), 10) || 0;
      const website = r.Website || r['Website Available'] || '';
      const mapsUrl = r['Map Link'] || r['Maps URL'] || '';

      const brandPersona = r.Brand_Persona || null;
      const specialtiesFound = r.Specialties_Found || null;
      const researchNotes = r.Research_Notes || null;
      const customMessage = r.Custom_Message || null;
      const researchSource = r.Custom_Message ? 'migrated_csv' : null;
      const researchedAt = r.Research_Date || (r.Custom_Message ? new Date().toISOString() : null);

      const status = getOutreachStatus(r) || 'Pending';
      const sentAt = r.Sent_Date || null;
      const consentValue = String(
        r['WhatsApp Opt-In'] || r['WhatsApp Opt In'] || r['Opt-In'] || r['Consent'] || ''
      ).trim().toLowerCase();
      const whatsappOptIn = ['yes', 'y', 'true', '1', 'opted-in', 'opted_in', 'consented'].includes(consentValue);
      const whatsappOptInAt = r['WhatsApp Opt-In Date'] || null;
      const whatsappOptInSource = r['WhatsApp Opt-In Source'] || (whatsappOptIn ? 'csv_import' : null);

      try {
        LeadRepository.upsert({
          campaignId,
          rawName,
          businessName: rawName,
          phone,
          displayPhone: getDisplayPhone(r),
          sector,
          category,
          city,
          locality,
          address,
          rating,
          reviewsCount,
          website,
          mapsUrl,
          brandPersona,
          specialtiesFound,
          researchNotes,
          customMessage,
          researchSource,
          researchedAt,
          status,
          sentAt,
          whatsappOptIn,
          whatsappOptInAt,
          whatsappOptInSource,
        });
        imported++;
      } catch (err) {
        if (err.message && err.message.includes('UNIQUE')) {
          duplicates++;
        }
      }
    }

    CampaignRepository.updateTotalLeads(campaignId);
    eventBus.log('success', `Ingested CSV "${filename}": ${imported} leads stored, ${duplicates} duplicates merged.`);
    return { success: true, campaignId, imported, duplicates, invalid, total: rows.length };
  }

  /**
   * Auto-migrate existing files on application boot
   */
  static autoMigrate() {
    const candidates = [
      path.join(env.UPLOADS_DIR, 'Delhi_NCR_Dental_Clinics_Contacts.csv'),
      path.join(env.ROOT_DIR, 'uploads', 'Delhi_NCR_Dental_Clinics_Contacts.csv'),
      path.join(env.ROOT_DIR, 'real_estate_leads_2026-10-07.csv'),
      path.join(env.ROOT_DIR, 'Google_Maps_B2B_Leads_2026-10-15.csv'),
      path.join(env.ROOT_DIR, 'leads.csv'),
    ];

    for (const file of candidates) {
      if (fs.existsSync(file)) {
        const filename = path.basename(file);
        const existing = CampaignRepository.findByFilename(filename);
        if (!existing) {
          console.log(`[LeadService] Auto-migrating "${filename}" into SQLite...`);
          LeadService.ingestCsv(file);
        }
      }
    }
  }

  /**
   * Query leads with filtering
   */
  static getLeads(filters = {}) {
    return LeadRepository.findFiltered(filters);
  }

  static getLeadById(id) {
    return LeadRepository.findById(id);
  }

  /**
   * Get overall database metrics
   */
  static getMetrics(campaignId = null) {
    return LeadRepository.getMetrics(campaignId);
  }

  /**
   * Update custom message for a lead
   */
  static updateMessage(id, customMessage) {
    return LeadRepository.updateCustomMessage(id, customMessage);
  }

  static updateSector(id, sector) {
    return LeadRepository.updateSector(id, sector);
  }

  static setWhatsAppOptIn(id, optedIn, source) {
    return LeadRepository.setWhatsAppOptIn(id, optedIn, source);
  }

  static approve(id) {
    return LeadRepository.approve(id);
  }

  /**
   * Export leads into CSV format
   */
  static exportCsv(filters = {}) {
    const { rows } = LeadRepository.findFiltered({ ...filters, limit: 100000, offset: 0 });

    const exportRows = rows.map((r, i) => ({
      '#': i + 1,
      'Business Name': r.business_name,
      'Phone Number': r.display_phone || r.phone,
      'Raw Phone': r.phone,
      'Sector': r.sector,
      'Category': r.category,
      'City': r.city,
      'Locality': r.locality,
      'Address': r.address,
      'Rating': r.rating,
      'Reviews Count': r.reviews_count,
      'Brand Persona': r.brand_persona || '',
      'Specialties Found': r.specialties_found || '',
      'Research Notes': r.research_notes || '',
      'Custom WhatsApp Message': r.custom_message || '',
      'Status': r.status,
      'WhatsApp Opt-In': r.whatsapp_opt_in ? 'yes' : 'no',
      'WhatsApp Opt-In Date': r.whatsapp_opt_in_at || '',
      'WhatsApp Opt-In Source': r.whatsapp_opt_in_source || '',
      'Research Date': r.researched_at || '',
      'Sent Date': r.sent_at || '',
      'Sender Number': r.sender_id || '',
      'Website': r.website || '',
      'Maps URL': r.maps_url || '',
    }));

    return '\ufeff' + stringify(exportRows, { header: true });
  }

  /**
   * List available CSV files
   */
  static listCsvFiles() {
    const files = [];
    const seen = new Set();

    const scanDir = (dir, locLabel) => {
      if (!fs.existsSync(dir)) return;
      fs.readdirSync(dir).forEach(file => {
        if (file.toLowerCase().endsWith('.csv') && !seen.has(file)) {
          seen.add(file);
          const fullPath = path.join(dir, file);
          const stat = fs.statSync(fullPath);
          files.push({
            filename: file,
            location: locLabel,
            fullPath,
            sizeBytes: stat.size,
            mtime: stat.mtime,
          });
        }
      });
    };

    scanDir(env.UPLOADS_DIR, 'uploads');
    scanDir(path.join(env.ROOT_DIR, 'uploads'), 'uploads');
    scanDir(env.ROOT_DIR, 'root');

    files.sort((a, b) => b.mtime - a.mtime);
    return files;
  }
}

// Auto-run migration
LeadService.autoMigrate();

module.exports = LeadService;
