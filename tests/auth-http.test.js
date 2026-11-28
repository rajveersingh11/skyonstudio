const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skyon-auth-http-'));
process.env.BOOTSTRAP_ADMIN_EMAIL = 'admin@example.test';
process.env.BOOTSTRAP_ADMIN_PASSWORD = 'a-secure-test-password';
const env = require('../src/config/env');
env.DATA_DIR = tempDir;

const db = require('../src/db/connection');
const { app } = require('../server');
const { AuthService } = require('../src/services/AuthService');
const WhatsAppService = require('../src/services/WhatsAppService');
const InboxRepository = require('../src/db/repositories/InboxRepository');

let server;
let origin;

test('HTTP auth, role checks, WhatsApp session access, and replies outside the window', async () => {
  await AuthService.bootstrapAdmin();
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;

  const unauthenticated = await fetch(`${origin}/api/leads`);
  assert.equal(unauthenticated.status, 401);

  const blockedLogin = await fetch(`${origin}/api/auth/login`, {
    method: 'POST',
    headers: { Origin: 'https://attacker.example', 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: process.env.BOOTSTRAP_ADMIN_EMAIL, password: process.env.BOOTSTRAP_ADMIN_PASSWORD }),
  });
  assert.equal(blockedLogin.status, 403);

  const adminLogin = await fetch(`${origin}/api/auth/login`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: process.env.BOOTSTRAP_ADMIN_EMAIL, password: process.env.BOOTSTRAP_ADMIN_PASSWORD }),
  });
  assert.equal(adminLogin.status, 200);
  const adminSession = await adminLogin.json();
  const adminCookie = adminLogin.headers.get('set-cookie').split(';')[0];
  const adminHeaders = {
    Origin: origin,
    Cookie: adminCookie,
    'X-CSRF-Token': adminSession.csrfToken,
    'Content-Type': 'application/json',
  };

  const missingCsrf = await fetch(`${origin}/api/auth/users`, {
    method: 'POST',
    headers: { Origin: origin, Cookie: adminCookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'agent@example.test',
      displayName: 'Test Agent',
      password: 'a-different-secure-password',
      role: 'agent',
    }),
  });
  assert.equal(missingCsrf.status, 403);

  const createAgent = await fetch(`${origin}/api/auth/users`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({
      email: 'agent@example.test',
      displayName: 'Test Agent',
      password: 'a-different-secure-password',
      role: 'agent',
    }),
  });
  assert.equal(createAgent.status, 201);

  const registerUser = await fetch(`${origin}/api/auth/register`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'registered@example.test', password: 'securePassword123' }),
  });
  assert.equal(registerUser.status, 201);
  const registerData = await registerUser.json();
  assert.equal(registerData.success, true);
  assert.equal(registerData.user.email, 'registered@example.test');
  assert.ok(registerUser.headers.get('set-cookie'));

  const agentLogin = await fetch(`${origin}/api/auth/login`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'agent@example.test', password: 'a-different-secure-password' }),
  });
  const agentSession = await agentLogin.json();
  const agentCookie = agentLogin.headers.get('set-cookie').split(';')[0];
  const agentHeaders = {
    ...adminHeaders,
    Cookie: agentCookie,
    'X-CSRF-Token': agentSession.csrfToken,
  };

  const deniedCampaign = await fetch(`${origin}/api/campaign/start`, {
    method: 'POST',
    headers: agentHeaders,
    body: JSON.stringify({}),
  });
  assert.equal(deniedCampaign.status, 403);

  const deniedSessionStart = await fetch(`${origin}/api/senders/session/start`, {
    method: 'POST',
    headers: agentHeaders,
    body: JSON.stringify({ mode: 'qr' }),
  });
  assert.equal(deniedSessionStart.status, 403);
  const deniedSessionRead = await fetch(`${origin}/api/senders/session`, {
    headers: { Cookie: agentCookie },
  });
  assert.equal(deniedSessionRead.status, 403);

  const adminSessionStatus = await fetch(`${origin}/api/senders/session`, {
    headers: { Cookie: adminCookie },
  });
  assert.equal(adminSessionStatus.status, 200);
  assert.equal((await adminSessionStatus.json()).session.state, 'disconnected');

  const invalidSessionStart = await fetch(`${origin}/api/senders/session/start`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ mode: 'invalid' }),
  });
  assert.equal(invalidSessionStart.status, 400);

  const originalStartSession = WhatsAppService.startSession;
  WhatsAppService.startSession = async ({ mode }) => ({
    state: mode === 'qr' ? 'qr' : 'pairing_code',
    connected: false,
    phoneNumber: null,
    qrCodeDataUrl: mode === 'qr' ? 'data:image/png;base64,test' : null,
    pairingCode: mode === 'phone' ? 'ABCD1234' : null,
    error: null,
  });
  try {
    const qrStart = await fetch(`${origin}/api/senders/session/start`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ mode: 'qr' }),
    });
    assert.equal(qrStart.status, 202);
    assert.equal((await qrStart.json()).session.state, 'qr');

    const phoneStart = await fetch(`${origin}/api/senders/session/start`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ mode: 'phone', phoneNumber: '+919999000005' }),
    });
    assert.equal(phoneStart.status, 202);
    assert.equal((await phoneStart.json()).session.state, 'pairing_code');

    const invalidPhoneStart = await fetch(`${origin}/api/senders/session/start`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({ mode: 'phone', phoneNumber: 'bad-number' }),
    });
    assert.equal(invalidPhoneStart.status, 400);
  } finally {
    WhatsAppService.startSession = originalStartSession;
  }

  const oldTimestamp = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
  InboxRepository.saveInboundMessage({
    providerMessageId: 'wwebjs-old-inbound-test',
    contactWaId: '919999000004',
    contactName: 'WhatsApp Contact',
    phoneNumberId: 'whatsapp-web',
    timestamp: oldTimestamp,
    type: 'text',
    body: 'Old inbound message',
  });

  const conversationsResponse = await fetch(`${origin}/api/inbox/conversations`, {
    headers: { Cookie: agentCookie },
  });
  const conversations = await conversationsResponse.json();
  assert.equal(conversations.conversations.length, 1);
  const conversationId = conversations.conversations[0].id;

  const expiredWindowReply = await fetch(`${origin}/api/inbox/conversations/${conversationId}/messages`, {
    method: 'POST',
    headers: agentHeaders,
    body: JSON.stringify({
      body: 'This must not be sent',
      clientMessageId: 'test-expired-window-message',
    }),
  });
  assert.equal(expiredWindowReply.status, 409);

  InboxRepository.saveInboundMessage({
    providerMessageId: 'wwebjs-current-inbound-test',
    contactWaId: '919999000004',
    contactName: 'WhatsApp Contact',
    phoneNumberId: 'whatsapp-web',
    timestamp: new Date().toISOString(),
    type: 'text',
    body: 'Recent inbound message',
  });

  const originalSendTextReply = WhatsAppService.sendTextReply;
  let sendCalls = 0;
  WhatsAppService.sendTextReply = async () => {
    sendCalls += 1;
    return 'wwebjs-reply-workflow-test';
  };
  try {
    const replyBody = JSON.stringify({
      body: 'Thanks for your message.',
      clientMessageId: 'test-client-message-id-0002',
    });
    const reply = await fetch(`${origin}/api/inbox/conversations/${conversationId}/messages`, {
      method: 'POST',
      headers: agentHeaders,
      body: replyBody,
    });
    assert.equal(reply.status, 201);

    const retry = await fetch(`${origin}/api/inbox/conversations/${conversationId}/messages`, {
      method: 'POST',
      headers: agentHeaders,
      body: replyBody,
    });
    assert.equal(retry.status, 200);
    assert.equal((await retry.json()).duplicate, true);
    assert.equal(sendCalls, 1);
  } finally {
    WhatsAppService.sendTextReply = originalSendTextReply;
  }

  const [storedConversation] = InboxRepository.getConversations();
  const storedMessages = InboxRepository.getMessages(storedConversation.id);
  assert.equal(storedMessages.length, 3);
  assert.equal(storedMessages[2].status, 'sent');

  const adminSettings = await fetch(`${origin}/api/settings/status`, {
    headers: { Cookie: adminCookie },
  });
  assert.equal(adminSettings.status, 200);
});

test.after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});
