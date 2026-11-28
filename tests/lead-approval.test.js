const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skyon-lead-workflow-'));
const env = require('../src/config/env');
env.DATA_DIR = tempDir;

const db = require('../src/db/connection');
const LeadRepository = require('../src/db/repositories/LeadRepository');
const DispatchLogRepository = require('../src/db/repositories/DispatchLogRepository');

test('approval requires opt-in and a saved message; message edits revoke approval', () => {
  const created = LeadRepository.upsert({
    businessName: 'Workflow Test Clinic',
    phone: '919999000001',
    sector: 'clinic',
    customMessage: 'Reviewed test draft',
    status: 'Drafted',
    whatsappOptIn: false,
  });
  const leadId = Number(created.lastInsertRowid);

  assert.equal(LeadRepository.approve(leadId).changes, 0);
  assert.equal(LeadRepository.findFiltered({ filter: 'sendable' }).total, 0);

  LeadRepository.setWhatsAppOptIn(leadId, true);
  assert.equal(LeadRepository.approve(leadId).changes, 1);
  assert.equal(LeadRepository.findFiltered({ filter: 'sendable' }).total, 1);
  assert.equal(LeadRepository.markSending(leadId).changes, 1);
  assert.equal(LeadRepository.markSending(leadId).changes, 0);
  assert.equal(LeadRepository.updateCustomMessage(leadId, 'Changed during send').changes, 0);
  assert.equal(LeadRepository.findById(leadId).status, 'Sending');

  LeadRepository.markFailed(leadId);
  LeadRepository.updateCustomMessage(leadId, 'Updated reviewed draft');
  assert.equal(LeadRepository.findById(leadId).status, 'Drafted');
  assert.equal(LeadRepository.findFiltered({ filter: 'sendable' }).total, 0);
});

test('daily sender counts include successful sends but not failures', () => {
  const created = LeadRepository.upsert({
    businessName: 'Dispatch Test Clinic',
    phone: '919999000002',
    sector: 'clinic',
    customMessage: 'Test',
  });
  const leadId = Number(created.lastInsertRowid);

  DispatchLogRepository.log({
    leadId,
    senderId: '919000000001',
    phone: '919999000002',
    businessName: 'Dispatch Test Clinic',
    messageContent: 'Test',
    status: 'sent',
  });
  DispatchLogRepository.log({
    leadId,
    senderId: '919000000001',
    phone: '919999000002',
    businessName: 'Dispatch Test Clinic',
    messageContent: 'Test',
    status: 'failed',
  });

  assert.equal(DispatchLogRepository.getSentToday('919000000001'), 1);
});

test.after(() => {
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});
