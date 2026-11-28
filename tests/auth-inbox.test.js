const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skyon-auth-inbox-'));
const env = require('../src/config/env');
env.DATA_DIR = tempDir;

const db = require('../src/db/connection');
const { AuthService } = require('../src/services/AuthService');
const InboxRepository = require('../src/db/repositories/InboxRepository');
const WhatsAppService = require('../src/services/WhatsAppService');

test('login creates an opaque session and rejects invalid credentials', async () => {
  const user = await AuthService.createUser({
    email: 'admin@example.test',
    displayName: 'Test Admin',
    password: 'a-secure-test-password',
    role: 'admin',
  });
  const session = await AuthService.login(user.email, 'a-secure-test-password');

  assert.ok(session.token);
  assert.ok(session.csrfToken);
  assert.equal(AuthService.getSession(session.token).id, user.id);
  assert.equal(await AuthService.login(user.email, 'wrong-password'), null);

  AuthService.deleteSession(session.token);
  assert.equal(AuthService.getSession(session.token), null);
});

test('WhatsApp Web inbound messages are idempotent and conversations persist replies', async () => {
  const timestamp = Math.floor(Date.now() / 1000);
  const message = {
    id: { _serialized: 'wwebjs-inbound-workflow-test' },
    from: '919999000003@c.us',
    notifyName: 'Inbox Test Contact',
    timestamp,
    type: 'chat',
    body: 'Hello from the test inbox',
  };

  assert.equal((await WhatsAppService.handleInboundMessage(message)).duplicate, false);
  assert.equal((await WhatsAppService.handleInboundMessage(message)).duplicate, true);
  assert.equal(await WhatsAppService.handleInboundMessage({
    ...message,
    id: { _serialized: 'wwebjs-group-message-test' },
    from: '120363000000000000@g.us',
  }), null);

  const [conversation] = InboxRepository.getConversations();
  assert.equal(conversation.unread_count, 1);
  assert.equal(conversation.last_message, 'Hello from the test inbox');

  const pending = InboxRepository.createPendingOutbound({
    conversationId: conversation.id,
    clientMessageId: 'test-client-message-id-0001',
    userId: 1,
    body: 'Thanks for contacting us.',
  });
  InboxRepository.updateOutboundMessage(pending.id, {
    providerMessageId: 'wamid.outbound-workflow-test',
    status: 'sent',
  });

  const messages = InboxRepository.getMessages(conversation.id);
  assert.deepEqual(messages.map(item => item.sender), ['inbound', 'outbound']);
  assert.equal(InboxRepository.getLastInboundAt(conversation.id), new Date(timestamp * 1000).toISOString());

  assert.equal(InboxRepository.deleteConversation(conversation.id), 1);
  assert.equal(InboxRepository.getMessages(conversation.id).length, 0);
});

test.after(() => {
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});
