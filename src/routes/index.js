/**
 * src/routes/index.js - Root API Router
 */
const express = require('express');
const router = express.Router();

const eventsRoutes = require('./events.routes');
const leadsRoutes = require('./leads.routes');
const sendersRoutes = require('./senders.routes');
const researchRoutes = require('./research.routes');
const campaignRoutes = require('./campaign.routes');
const knowledgeRoutes = require('./knowledge.routes');
const inboxRoutes = require('./inbox.routes');

router.use('/', eventsRoutes);
router.use('/', leadsRoutes);
router.use('/', sendersRoutes);
router.use('/', inboxRoutes);
router.use('/', researchRoutes);
router.use('/', campaignRoutes);
router.use('/', knowledgeRoutes);

module.exports = router;
