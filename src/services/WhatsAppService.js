const path = require('node:path');
const { Client, LocalAuth } = require('whatsapp-web.js');
const QRCode = require('qrcode');
const env = require('../config/env');
const DispatchLogRepository = require('../db/repositories/DispatchLogRepository');
const InboxRepository = require('../db/repositories/InboxRepository');
const eventBus = require('../utils/eventBus');

function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

class WhatsAppService {
  constructor() {
    this.client = null;
    this.state = 'disconnected';
    this.qrCodeDataUrl = null;
    this.pairingCode = null;
    this.error = null;
  }

  getConnectedNumber(client = this.client) {
    return normalizePhone(client && client.info && client.info.wid && client.info.wid.user);
  }

  getPublicStatus() {
    return {
      state: this.state,
      connected: this.state === 'ready',
      phoneNumber: this.getConnectedNumber() || null,
    };
  }

  getSessionStatus() {
    return {
      ...this.getPublicStatus(),
      qrCodeDataUrl: this.qrCodeDataUrl,
      pairingCode: this.pairingCode,
      error: this.error,
    };
  }

  getConfigurationStatus() {
    return {
      provider: 'WhatsApp Web (unofficial)',
      apiReady: this.state === 'ready',
      sessionState: this.state,
      displayPhoneNumber: this.getConnectedNumber() || null,
      geminiConfigured: Boolean(env.GEMINI_API_KEY),
      geminiModel: env.GEMINI_MODEL,
      appOriginConfigured: Boolean(env.APP_ORIGIN),
    };
  }

  getAllSenders() {
    const number = this.getConnectedNumber();
    const status = this.state === 'ready'
      ? 'ready'
      : ['qr', 'pairing_code', 'authenticated'].includes(this.state)
        ? 'awaiting_scan'
        : this.state === 'connecting'
          ? 'connecting'
          : 'disconnected';
    const senderId = number || 'whatsapp-web';
    return [{
      senderId,
      status,
      provider: 'whatsapp_web',
      number: number || null,
      sentToday: DispatchLogRepository.getSentToday(senderId),
      dailyCap: env.DEFAULT_DAILY_CAP,
    }];
  }

  getSender(senderId) {
    const sender = this.getAllSenders()[0];
    if (senderId && senderId !== sender.senderId && senderId !== 'default' &&
        senderId !== 'whatsapp-web') return null;
    return { ...sender, number: sender.number || sender.senderId };
  }

  async startSession({ mode = 'qr', phoneNumber = '' } = {}) {
    if (!['qr', 'phone'].includes(mode)) {
      throw new Error('Choose QR or phone-number pairing.');
    }
    const normalizedPhone = normalizePhone(phoneNumber);
    if (mode === 'phone' && !/^\d{10,15}$/.test(normalizedPhone)) {
      throw new Error('Enter a phone number with country code, using 10–15 digits.');
    }
    if (this.client && ['connecting', 'qr', 'pairing_code', 'authenticated', 'ready'].includes(this.state)) {
      return this.getSessionStatus();
    }

    this.state = 'connecting';
    this.qrCodeDataUrl = null;
    this.pairingCode = null;
    this.error = null;

    const client = new Client({
      authStrategy: new LocalAuth({
        dataPath: path.join(env.ROOT_DIR, '.wwebjs_auth'),
      }),
      puppeteer: {
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
      },
      ...(mode === 'phone'
        ? { pairWithPhoneNumber: { phoneNumber: normalizedPhone, showNotification: true } }
        : {}),
    });
    this.client = client;
    this.registerClientEvents(client);
    this.emitStatus();

    client.initialize().catch(error => this.failSession(client, error));
    return this.getSessionStatus();
  }

  registerClientEvents(client) {
    client.on('qr', qr => {
      if (this.client !== client) return;
      this.state = 'qr';
      this.qrCodeDataUrl = null;
      this.pairingCode = null;
      this.emitStatus();
      QRCode.toDataURL(qr, { width: 256, margin: 1 })
        .then(dataUrl => {
          if (this.client !== client) return;
          this.qrCodeDataUrl = dataUrl;
          this.emitStatus();
        })
        .catch(error => this.failSession(client, error));
    });

    client.on('code', code => {
      if (this.client !== client) return;
      this.state = 'pairing_code';
      this.qrCodeDataUrl = null;
      this.pairingCode = String(code);
      this.emitStatus();
    });

    client.on('authenticated', () => {
      if (this.client !== client) return;
      this.state = 'authenticated';
      this.qrCodeDataUrl = null;
      this.pairingCode = null;
      this.emitStatus();
    });

    client.on('ready', () => {
      if (this.client !== client) return;
      this.state = 'ready';
      this.qrCodeDataUrl = null;
      this.pairingCode = null;
      this.error = null;
      eventBus.log('success', `WhatsApp Web connected as +${this.getConnectedNumber(client)}.`);
      this.emitStatus();
    });

    client.on('message', message => {
      this.handleInboundMessage(message).catch(error => {
        eventBus.log('error', `Could not persist an incoming WhatsApp message: ${error.message}`);
      });
    });

    client.on('message_ack', (message, ack) => {
      const providerMessageId = message && message.id && message.id._serialized;
      const statuses = { '-1': 'failed', 0: 'pending', 1: 'sent', 2: 'delivered', 3: 'read', 4: 'read' };
      const status = statuses[String(ack)];
      if (!providerMessageId || !status) return;
      if (InboxRepository.updateProviderStatus(providerMessageId, status)) {
        eventBus.emit('inbox:update', { providerMessageId });
      }
    });

    client.on('auth_failure', message => {
      this.failSession(client, new Error(`WhatsApp authentication failed: ${message}`));
    });

    client.on('disconnected', reason => {
      if (this.client !== client) return;
      this.client = null;
      this.state = 'disconnected';
      this.qrCodeDataUrl = null;
      this.pairingCode = null;
      this.error = `WhatsApp Web disconnected: ${reason}`;
      eventBus.log('warn', this.error);
      this.emitStatus();
    });

    client.on('error', error => this.failSession(client, error));
  }

  failSession(client, error) {
    if (this.client !== client) return;
    const errorMessage = error instanceof Error ? error.message : String(error);
    this.client = null;
    this.state = 'error';
    this.qrCodeDataUrl = null;
    this.pairingCode = null;
    this.error = errorMessage || 'WhatsApp Web connection failed.';
    eventBus.log('error', this.error);
    this.emitStatus();
    client.destroy().catch(cleanupError => {
      console.error(`Could not close the WhatsApp browser after an error: ${cleanupError.message}`);
    });
  }

  async handleInboundMessage(message) {
    if (!message || message.fromMe) return null;
    const remoteId = String(message.from || '');
    if (remoteId.endsWith('@g.us') || remoteId === 'status@broadcast') return null;

    let phone = remoteId.endsWith('@c.us') ? remoteId.slice(0, -5) : remoteId;
    if (!/^\d{7,15}$/.test(phone) && remoteId.endsWith('@lid') && message.getContact) {
      const contact = await message.getContact();
      phone = normalizePhone(contact && contact.number);
    }
    if (!/^\d{7,15}$/.test(phone)) return null;
    const providerMessageId = message.id && message.id._serialized;
    if (!providerMessageId) return null;

    const timestamp = Number(message.timestamp);
    const sentAt = Number.isFinite(timestamp) && timestamp > 0
      ? new Date(timestamp * 1000).toISOString()
      : new Date().toISOString();
    const saved = InboxRepository.saveInboundMessage({
      providerMessageId,
      contactWaId: phone,
      contactName: message.notifyName || null,
      phoneNumberId: this.getConnectedNumber() || 'whatsapp-web',
      timestamp: sentAt,
      type: message.type === 'chat' ? 'text' : (message.type || 'unknown'),
      body: message.body || (message.type && message.type !== 'chat' ? `[${message.type} message]` : ''),
    });
    if (!saved.duplicate) {
      eventBus.emit('inbox:update', { conversationId: saved.conversationId });
    }
    return saved;
  }

  emitStatus() {
    eventBus.emit('sender:update', this.getPublicStatus());
  }

  async sendCampaignMessage(targetPhone, text) {
    return this.sendTextReply(targetPhone, text);
  }

  async sendTextReply(targetPhone, text) {
    if (!this.client || this.state !== 'ready') {
      throw new Error('WhatsApp Web is not connected. An administrator must link a device first.');
    }
    const phone = normalizePhone(targetPhone);
    if (!/^\d{7,15}$/.test(phone)) {
      throw new Error('The WhatsApp recipient number is invalid.');
    }

    try {
      const message = await this.client.sendMessage(`${phone}@c.us`, text);
      const providerMessageId = message && message.id && message.id._serialized;
      if (!providerMessageId) {
        const error = new Error('WhatsApp did not return a message ID; delivery could not be confirmed.');
        error.deliveryAmbiguous = true;
        throw error;
      }
      return providerMessageId;
    } catch (cause) {
      if (cause.deliveryAmbiguous) throw cause;
      const detail = cause instanceof Error ? cause.message : String(cause);
      const error = new Error(`Could not confirm WhatsApp message delivery: ${detail}`);
      error.deliveryAmbiguous = true;
      throw error;
    }
  }

  async sendTestMessage(targetPhone, customText) {
    if (!customText || !String(customText).trim()) {
      throw new Error('A saved message draft is required for a test send.');
    }
    return this.sendTextReply(targetPhone, String(customText).trim());
  }

  async stopSession() {
    const client = this.client;
    this.client = null;
    this.state = 'disconnected';
    this.qrCodeDataUrl = null;
    this.pairingCode = null;
    this.error = null;
    this.emitStatus();
    if (client) await client.destroy();
  }
}

module.exports = new WhatsAppService();
