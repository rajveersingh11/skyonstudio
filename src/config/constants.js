/**
 * src/config/constants.js - Domain Constants & Enums
 */
module.exports = {
  SECTORS: {
    CLINIC: 'clinic',
    REALESTATE: 'realestate',
    JEWELLERY: 'jewellery',
    GENERAL: 'general',
  },
  
  LEAD_STATUS: {
    PENDING: 'Pending',
    SENT: 'Sent',
    FAILED: 'Failed',
    DUPLICATE: 'Duplicate',
    NOT_ON_WHATSAPP: 'Not on WhatsApp',
    REPLIED: 'Replied',
  },
  
  RESEARCH_ENGINES: {
    CHROME: 'chrome',
    GEMINI_GROUNDING: 'gemini_grounding',
  },
  
  RESEARCH_SOURCES: {
    CHROME_AI: 'chrome_browser_ai',
    CHROME_TEMPLATE: 'chrome_browser_template',
    GEMINI_GROUNDING: 'gemini_grounding',
    MIGRATED_CSV: 'migrated_csv',
  },
};
