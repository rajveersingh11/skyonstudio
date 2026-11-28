/**
 * src/routes/events.routes.js - Server-Sent Events (SSE) Real-time Stream
 */
const express = require('express');
const router = express.Router();
const eventBus = require('../utils/eventBus');

let sseClients = [];

function broadcast(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  sseClients.forEach(c => {
    try { c.res.write(payload); } catch (e) {}
  });
}

// Forward all eventBus events to SSE clients
eventBus.on('log', data => broadcast('log', data));
eventBus.on('sender:update', data => broadcast('sender:update', data));
eventBus.on('research:progress', data => broadcast('research:progress', data));
eventBus.on('research:wait', data => broadcast('research:wait', data));
eventBus.on('research:item_complete', data => broadcast('research:item_complete', data));
eventBus.on('research:completed', data => broadcast('research:completed', data));
eventBus.on('campaign:progress', data => broadcast('campaign:progress', data));
eventBus.on('campaign:completed', data => broadcast('campaign:completed', data));
eventBus.on('inbox:update', data => broadcast('inbox:update', data));

// Heartbeat keepalive every 25s
const heartbeat = setInterval(() => {
  sseClients.forEach(c => {
    try { c.res.write(': keepalive\n\n'); } catch (e) {}
  });
}, 25000);
heartbeat.unref();

router.get(['/events', '/'], (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  const clientId = Date.now();
  const clientObj = { id: clientId, res };
  sseClients.push(clientObj);

  res.write(`event: connected\ndata: ${JSON.stringify({ message: 'Live SSE event stream active', clientId })}\n\n`);

  req.on('close', () => {
    sseClients = sseClients.filter(c => c.id !== clientId);
  });
});

module.exports = router;
