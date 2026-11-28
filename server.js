/**
 * server.js - SKYON WhatsApp Outreach & AI Research Studio
 * Modular Application Bootstrap Entrypoint
 */
const express = require('express');
const path = require('path');
const env = require('./src/config/env');
const apiRoutes = require('./src/routes');
const eventsRoutes = require('./src/routes/events.routes');
const authRoutes = require('./src/routes/auth.routes');
const { AuthService } = require('./src/services/AuthService');
const { requireAuth } = require('./src/middleware/auth');
const LeadService = require('./src/services/LeadService');

const app = express();
app.set('trust proxy', env.TRUST_PROXY);
app.disable('x-powered-by');

// Middleware
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(env.PUBLIC_DIR));

app.use('/api/auth', authRoutes);
app.use('/api', requireAuth, apiRoutes);
app.use('/events', requireAuth, eventsRoutes);

// Fallback to SPA index.html
app.use((req, res) => {
  res.sendFile(path.join(env.PUBLIC_DIR, 'index.html'));
});

async function start() {
  if (process.env.NODE_ENV === 'production') {
    let configuredOrigin;
    try {
      configuredOrigin = env.APP_ORIGIN && new URL(env.APP_ORIGIN);
    } catch {
      throw new Error('APP_ORIGIN must be a valid public HTTPS origin.');
    }
    if (!configuredOrigin || configuredOrigin.protocol !== 'https:' ||
        configuredOrigin.origin !== env.APP_ORIGIN.replace(/\/$/, '')) {
      throw new Error('Set APP_ORIGIN to the public HTTPS origin before production startup.');
    }
  }
  await AuthService.bootstrapAdmin();
  return app.listen(env.PORT, () => {
    const metrics = LeadService.getMetrics();
    console.log('========================================================');
    console.log(`SKYON WhatsApp Studio running at http://localhost:${env.PORT}`);
    console.log(`SQLite database: data/skyon.db (${metrics.total} leads, ${metrics.researched} researched)`);
    console.log(`Public UI directory: ${env.PUBLIC_DIR}`);
    console.log('========================================================\n');
  });
}

if (require.main === module) {
  start().catch(err => {
    console.error(`Application startup failed: ${err.message}`);
    process.exitCode = 1;
  });
}

module.exports = { app, start };
