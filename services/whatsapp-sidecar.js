/**
 * services/whatsapp-sidecar.js - Decoupled WhatsApp Outreach Gateway
 *
 * Runs locally or on any server with Node.js & Chromium.
 * Connects to WhatsApp Web via QR code, synchronizes connection status
 * with your Cloudflare Studio Worker, and dispatches approved campaigns.
 *
 * Usage:
 *   node services/whatsapp-sidecar.js
 */

const path = require('node:path');
const { Client, LocalAuth } = require('whatsapp-web.js');
const QRCode = require('qrcode');

const STUDIO_URL = (process.env.STUDIO_URL || 'https://skyonstudio.skyonstudio.workers.dev').replace(/\/+$/, '');
const SYNC_INTERVAL_MS = 6000;
const MIN_DELAY_SEC = parseInt(process.env.MIN_DELAY_SECONDS || '30', 10);
const MAX_DELAY_SEC = parseInt(process.env.MAX_DELAY_SECONDS || '60', 10);

console.log('--------------------------------------------------');
console.log('🤖 SKYON WhatsApp Outreach Sidecar Gateway');
console.log(`📡 Connected Studio: ${STUDIO_URL}`);
console.log(`⏱️ Anti-Ban Delay: ${MIN_DELAY_SEC}s - ${MAX_DELAY_SEC}s`);
console.log('--------------------------------------------------\n');

let clientState = 'connecting';
let connectedPhone = null;
let currentQrDataUrl = null;
let isDispatching = false;

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function getRandomDelay(min, max) {
  return (Math.floor(Math.random() * (max - min + 1)) + min) * 1000;
}

async function syncWithStudio() {
  try {
    const res = await fetch(`${STUDIO_URL}/api/senders/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: clientState,
        phoneNumber: connectedPhone,
        qrCodeDataUrl: currentQrDataUrl,
      }),
    });

    if (!res.ok) {
      console.warn(`[Sync] Studio returned HTTP ${res.status}`);
      return;
    }

    const data = await res.json();
    if (data.queue && data.queue.length > 0 && clientState === 'ready' && !isDispatching) {
      dispatchQueue(data.queue);
    }
  } catch (err) {
    console.warn(`[Sync] Studio unreachable (${err.message})`);
  }
}

async function reportDelivery(leadId, status, messageContent, error = null) {
  try {
    await fetch(`${STUDIO_URL}/api/senders/delivery-status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leadId, status, messageContent, error }),
    });
  } catch (err) {
    console.error(`[Delivery] Failed to report status for lead ${leadId}:`, err.message);
  }
}

async function dispatchQueue(queue) {
  isDispatching = true;
  console.log(`\n🚀 [Dispatch] Received ${queue.length} approved lead(s) for sending...`);

  for (const item of queue) {
    const phone = String(item.phone || '').replace(/\D/g, '');
    const message = item.custom_message;

    if (!phone || !message) {
      await reportDelivery(item.id, 'Failed', message, 'Invalid phone number or empty message');
      continue;
    }

    const jid = `${phone}@c.us`;
    console.log(`📤 Sending message to ${item.business_name || phone} (${phone})...`);

    try {
      await client.sendMessage(jid, message);
      console.log(`✅ Sent successfully to ${phone}!`);
      await reportDelivery(item.id, 'Sent', message);
    } catch (err) {
      console.error(`❌ Send failed for ${phone}:`, err.message);
      await reportDelivery(item.id, 'Failed', message, err.message);
    }

    const delay = getRandomDelay(MIN_DELAY_SEC, MAX_DELAY_SEC);
    console.log(`⏳ Waiting ${Math.round(delay / 1000)}s before next message...`);
    await sleep(delay);
  }

  isDispatching = false;
  console.log('🏁 [Dispatch] Queue processed.\n');
}

// Initialize WhatsApp Web Client
const client = new Client({
  authStrategy: new LocalAuth({
    dataPath: path.join(__dirname, '..', '.wwebjs_auth'),
  }),
  puppeteer: {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  },
});

client.on('qr', async qr => {
  clientState = 'awaiting_scan';
  console.log('\n📲 WhatsApp Web QR Code generated! Scan it with your phone:\n');
  try {
    // Generate terminal ASCII QR
    const qrTerminal = await QRCode.toString(qr, { type: 'terminal', small: true });
    console.log(qrTerminal);
    currentQrDataUrl = await QRCode.toDataURL(qr);
  } catch (err) {
    console.warn('Could not render terminal QR:', err.message);
  }
  syncWithStudio();
});

client.on('authenticated', () => {
  clientState = 'authenticated';
  currentQrDataUrl = null;
  console.log('🔑 WhatsApp Web authenticated successfully!');
  syncWithStudio();
});

client.on('ready', () => {
  clientState = 'ready';
  currentQrDataUrl = null;
  const number = client.info && client.info.wid && client.info.wid.user;
  connectedPhone = number ? `+${number}` : 'Connected';
  console.log(`🟢 WhatsApp Web ready and connected as ${connectedPhone}!`);
  console.log('📡 Listening for approved campaign leads from Studio...\n');
  syncWithStudio();
});

client.on('disconnected', reason => {
  clientState = 'disconnected';
  connectedPhone = null;
  currentQrDataUrl = null;
  console.warn(`🔴 WhatsApp Web disconnected: ${reason}`);
  syncWithStudio();
});

client.on('auth_failure', msg => {
  clientState = 'auth_failure';
  console.error(`❌ WhatsApp auth failure: ${msg}`);
  syncWithStudio();
});

// Start background sync loop
setInterval(syncWithStudio, SYNC_INTERVAL_MS);

// Launch client
client.initialize().catch(err => {
  console.error('Fatal WhatsApp Web initialization error:', err);
});
