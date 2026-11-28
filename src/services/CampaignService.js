/**
 * src/services/CampaignService.js - WhatsApp Outreach Dispatcher Service
 */
const env = require('../config/env');
const LeadRepository = require('../db/repositories/LeadRepository');
const DispatchLogRepository = require('../db/repositories/DispatchLogRepository');
const InboxRepository = require('../db/repositories/InboxRepository');
const WhatsAppService = require('./WhatsAppService');
const eventBus = require('../utils/eventBus');

function getIndiaHour(date = new Date()) {
  return Number(new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(date));
}

class CampaignService {
  constructor() {
    this.activeTask = { running: false, abort: false };
  }

  isBusy() {
    return this.activeTask.running;
  }

  stop() {
    if (this.activeTask.running) {
      this.activeTask.abort = true;
      eventBus.log('warn', 'Campaign paused/stopped by user.');
    }
  }

  async runCampaign({ senderId, limit = 10, dailyCap = env.DEFAULT_DAILY_CAP, minDelay = 45, maxDelay = 90, sector = null, campaignId = null }) {
    if (this.activeTask.running) {
      throw new Error('A campaign dispatch is already currently running.');
    }

    const requestedLimit = limit === 'all' ? env.DEFAULT_DAILY_CAP : Number(limit);
    const requestedCap = Number(dailyCap);
    const minimumDelay = Number(minDelay);
    const maximumDelay = Number(maxDelay);
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1) {
      throw new Error('Campaign limit must be a positive whole number.');
    }
    if (!Number.isInteger(requestedCap) || requestedCap < 1 || requestedCap > env.DEFAULT_DAILY_CAP) {
      throw new Error(`Daily cap must be between 1 and ${env.DEFAULT_DAILY_CAP} messages per sender.`);
    }
    if (!Number.isFinite(minimumDelay) || !Number.isFinite(maximumDelay) ||
        minimumDelay < env.DEFAULT_MIN_DELAY_S || maximumDelay < minimumDelay ||
        maximumDelay > env.DEFAULT_MAX_DELAY_S) {
      throw new Error(`Message delay must be between ${env.DEFAULT_MIN_DELAY_S} and ${env.DEFAULT_MAX_DELAY_S} seconds.`);
    }
    const currentHour = getIndiaHour();
    if (currentHour < env.SEND_WINDOW.start || currentHour >= env.SEND_WINDOW.end) {
      throw new Error(`Campaigns may only run between ${env.SEND_WINDOW.start}:00 and ${env.SEND_WINDOW.end}:00 India time.`);
    }

    const sender = WhatsAppService.getSender(senderId);
    if (!sender || sender.status !== 'ready') {
      throw new Error(`WhatsApp sender "${senderId}" is not connected!`);
    }

    const senderNumber = sender.number || senderId;
    const remainingCap = Math.max(0, requestedCap - DispatchLogRepository.getSentToday(senderNumber));
    if (remainingCap === 0) {
      return { success: true, started: false, count: 0, message: 'This sender has reached its daily message cap.' };
    }

    const { rows: queue } = LeadRepository.findFiltered({
      campaignId,
      sector,
      filter: 'sendable',
      limit: Math.min(requestedLimit, remainingCap),
    });

    if (queue.length === 0) {
      return { success: true, started: false, count: 0, message: 'No leads with documented opt-in and saved approval are ready to send.' };
    }

    this.activeTask = { running: true, abort: false };
    const total = queue.length;
    eventBus.log('info', `🚀 Campaign started: Sending to ${total} leads via sender "${senderId}"...`);

    (async () => {
      let sentCount = 0;

      for (let i = 0; i < queue.length; i++) {
        if (this.activeTask.abort) break;
        const hour = getIndiaHour();
        if (hour < env.SEND_WINDOW.start || hour >= env.SEND_WINDOW.end) {
          eventBus.log('warn', 'Campaign stopped because the India-time sending window has ended.');
          break;
        }

        const lead = queue[i];
        const name = lead.business_name;
        const phone = lead.phone;
        const messageText = lead.custom_message;

        eventBus.log('info', `[${i + 1}/${total}] Contacting ${name} (${phone})...`);

        const claimed = LeadRepository.markSending(lead.id);
        if (!claimed.changes) {
          eventBus.log('warn', `Skipping ${name}: its approved send state changed before dispatch.`);
          continue;
        }

        let providerMessageId;
        let sendError;
        try {
          providerMessageId = await WhatsAppService.sendCampaignMessage(phone, messageText);
        } catch (err) {
          sendError = err;
        }

        if (sendError) {
          if (sendError.deliveryAmbiguous) {
            this.activeTask.abort = true;
            eventBus.log('error', `Delivery status is uncertain for ${name}. Dispatch stopped; verify the conversation before retrying: ${sendError.message}`);
          } else {
            LeadRepository.markFailed(lead.id);
            lead.status = 'Failed';
            DispatchLogRepository.log({
              leadId: lead.id,
              senderId: sender.number || senderId,
              phone,
              businessName: name,
              messageContent: messageText,
              status: 'failed',
              error: sendError.message,
            });
            eventBus.log('error', `✗ Delivery failed for ${name}: ${sendError.message}`);
          }
        } else {
          sentCount++;
          try {
            LeadRepository.markSent(lead.id, sender.number || senderId);
            lead.status = 'Sent';
            InboxRepository.saveCampaignOutbound({
              providerMessageId,
              targetPhone: phone,
              phoneNumberId: sender.number || senderId,
              body: messageText,
            });
            DispatchLogRepository.log({
              leadId: lead.id,
              senderId: sender.number || senderId,
              phone,
              businessName: name,
              messageContent: messageText,
              status: 'sent',
            });
            eventBus.emit('inbox:update', { phone });
            eventBus.log('success', `✓ [${sentCount}/${total}] Sent through WhatsApp Web for ${name} (${phone})`);
          } catch (persistErr) {
            this.activeTask.abort = true;
            eventBus.log('error', `WhatsApp sent a message for ${name}, but local persistence failed. Dispatch stopped; verify the conversation before retrying: ${persistErr.message}`);
          }
        }

        const waitSec = i < queue.length - 1 && !this.activeTask.abort
          ? Math.floor(minimumDelay + Math.random() * (maximumDelay - minimumDelay + 1))
          : 0;
        const stats = LeadRepository.getMetrics();
        eventBus.emit('campaign:progress', {
          current: i + 1,
          total,
          sentCount,
          delaySeconds: waitSec,
          senderId,
          senderSentToday: DispatchLogRepository.getSentToday(senderNumber),
          businessName: name,
          phone,
          status: lead.status,
          stats,
        });

        if (waitSec > 0) {
          eventBus.log('info', `Waiting ${waitSec}s safety delay before next message...`);
          for (let seconds = waitSec; seconds > 0 && !this.activeTask.abort; seconds--) {
            eventBus.emit('campaign:progress', {
              current: i + 1,
              total,
              sentCount,
              delaySeconds: seconds,
              senderId,
              senderSentToday: DispatchLogRepository.getSentToday(senderNumber),
              businessName: name,
              phone,
              status: lead.status,
            });
            await new Promise(r => setTimeout(r, 1000));
          }
        }
      }

      this.activeTask.running = false;
      const finalStats = LeadRepository.getMetrics();
      eventBus.log('success', `🎉 Campaign finished! ${sentCount} messages successfully delivered.`);
      eventBus.emit('campaign:completed', {
        sent: sentCount,
        total,
        senderId,
        senderSentToday: DispatchLogRepository.getSentToday(senderNumber),
        stats: finalStats,
      });
    })().catch(err => {
      this.activeTask.running = false;
      eventBus.log('error', `Campaign error: ${err.message}`);
    });

    return { success: true, started: true, count: total, message: `Campaign launched for ${total} approved leads.` };
  }
}

const campaignService = new CampaignService();
module.exports = campaignService;
