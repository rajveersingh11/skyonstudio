/**
 * src/config/env.js - Centralized Environment Configuration
 */
require('dotenv').config();
const path = require('path');

module.exports = {
  PORT: parseInt(process.env.PORT, 10) || 3000,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || null,
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  SKYON_WEBSITE: process.env.SKYON_WEBSITE || 'https://skyonitsolutions.com',
  APP_ORIGIN: process.env.APP_ORIGIN || null,
  TRUST_PROXY: process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) : 0,
  
  // Paths
  ROOT_DIR: path.resolve(__dirname, '../../'),
  DATA_DIR: path.resolve(__dirname, '../../data'),
  UPLOADS_DIR: path.resolve(__dirname, '../../data/uploads'),
  PUBLIC_DIR: path.resolve(__dirname, '../../public'),
  
  // Safety Caps
  DEFAULT_DAILY_CAP: 30,
  DEFAULT_MIN_DELAY_S: 45,
  DEFAULT_MAX_DELAY_S: 90,
  SEND_WINDOW: { start: 10, end: 19 },
};
