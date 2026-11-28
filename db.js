/**
 * db.js - Shim re-exporting from src/db/connection and repositories
 */
const db = require('./src/db/connection');
const LeadRepository = require('./src/db/repositories/LeadRepository');
const CampaignRepository = require('./src/db/repositories/CampaignRepository');
const DispatchLogRepository = require('./src/db/repositories/DispatchLogRepository');
const LeadService = require('./src/services/LeadService');

module.exports = {
  db,
  LeadRepository,
  CampaignRepository,
  DispatchLogRepository,
  importCsvToDb: (filePath, name, sector) => LeadService.ingestCsv(filePath, name, sector),
  getLeads: (filters) => LeadRepository.findFiltered(filters),
  getLeadStats: (campaignId) => LeadRepository.getMetrics(campaignId),
  updateLeadResearch: (id, result) => LeadRepository.updateResearch(id, result),
  updateLeadMessage: (id, msg) => LeadRepository.updateCustomMessage(id, msg),
  markLeadSent: (id, params) => {
    LeadRepository.markSent(id, params.senderId);
    DispatchLogRepository.log({ leadId: id, ...params, status: 'sent' });
  },
  markLeadFailed: (id, params) => {
    LeadRepository.markFailed(id);
    DispatchLogRepository.log({ leadId: id, ...params, status: 'failed' });
  },
  exportLeadsToCsv: (filters) => LeadService.exportCsv(filters),
  getCampaigns: () => CampaignRepository.findAll(),
};
