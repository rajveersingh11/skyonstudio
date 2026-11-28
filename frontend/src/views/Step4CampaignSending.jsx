import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { ConfirmationModal } from '../components/common/ConfirmationModal';
import {
  Send,
  ShieldCheck,
  Smartphone,
  Sliders,
  Clock,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Play,
  Pause,
  MessageSquareText
} from 'lucide-react';

export function Step4CampaignSending() {
  const {
    senders,
    leads,
    activeSender,
    campaignSettings,
    setCampaignSettings,
    isCampaignRunning,
    setIsCampaignRunning,
    campaignProgress,
    setCampaignProgress,
    setTestSendModalOpen,
    addToast,
    activeSenderId,
    user
  } = useApp();

  const [confirmCampaignOpen, setConfirmCampaignOpen] = useState(false);
  const isAdmin = user?.role === 'admin';

  const toggleCampaign = async () => {
    if (!isCampaignRunning) {
      setConfirmCampaignOpen(true);
      return;
    }

    try {
      await api.stopCampaign();
      setIsCampaignRunning(false);
      addToast('Campaign stop requested.', 'warning');
    } catch (err) {
      addToast(`Could not stop campaign: ${err.message}`, 'error');
    }
  };

  const startCampaign = async () => {
    setConfirmCampaignOpen(false);
    const approvedCount = leads.filter(lead => lead.status === 'Approved' && lead.whatsapp_opt_in).length;
    if (!approvedCount) {
      addToast('Approve a saved message for a lead with documented opt-in before starting.', 'warning');
      return;
    }

    try {
      const result = await api.startCampaign({
        senderId: activeSenderId || 'default',
        limit: campaignSettings.dailyCap,
        dailyCap: campaignSettings.dailyCap,
        minDelay: campaignSettings.minDelay,
        maxDelay: campaignSettings.maxDelay,
      });
      setIsCampaignRunning(Boolean(result.started));
      if (result.started) {
        addToast(`Campaign started for ${result.count} approved lead${result.count === 1 ? '' : 's'}.`, 'success');
      } else {
        addToast(result.message, 'info');
      }
    } catch (err) {
      setIsCampaignRunning(false);
      addToast(`Campaign could not start: ${err.message}`, 'error');
    }
  };

  // Calculate dynamic safety score
  let safetyScore = 100;
  if (campaignSettings.minDelay < 45) safetyScore -= 25;
  if (campaignSettings.dailyCap > 30) safetyScore -= 20;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-brand-orange px-2 py-0.5 rounded-full bg-brand-orange/10 uppercase tracking-wide">
              Pipeline Stage 4
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
              Campaigns & Safe Sending Dispatch
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Admin-only campaigns send through the linked WhatsApp Web session, with server-enforced opt-in, approval, caps, delays, and sending windows.
          </p>
        </div>

        <button
          onClick={toggleCampaign}
          disabled={!isAdmin}
          className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white shadow-card transition-all flex items-center gap-2 self-start sm:self-auto ${
            isCampaignRunning
              ? 'bg-amber-500 hover:bg-amber-600'
              : 'bg-brand-orange hover:bg-brand-orange-hover shadow-glow-orange'
          }`}
        >
          {isCampaignRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span>{isAdmin ? (isCampaignRunning ? 'Pause Campaign' : 'Start Approved Campaign') : 'Admin permission required'}</span>
        </button>
      </div>

      {/* Safety Score Indicator Card */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-white/10 flex items-center justify-center font-black text-2xl text-emerald-400 flex-shrink-0">
            {safetyScore}%
          </div>
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                PROVIDER AND CONSENT SAFEGUARDS
              </span>
            </div>
            <h3 className="text-base font-bold text-white mt-0.5">
              Linked WhatsApp Web Session Required
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Rate limits do not guarantee provider-policy compliance. Contact only people who have explicitly opted in.
            </p>
          </div>
        </div>

        {/* Live Countdown Clock if campaign is running */}
        <div className="bg-white/10 backdrop-blur-md px-4 py-2.5 rounded-xl border border-white/10 text-center">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 block">
            Next Message Countdown
          </span>
          <span className="text-xl font-mono font-black text-brand-orange">
            {isCampaignRunning && campaignProgress.countdown > 0
              ? `00:${campaignProgress.countdown.toString().padStart(2, '0')}`
              : (isCampaignRunning ? 'Sending' : 'Ready')}
          </span>
        </div>
      </div>

      {/* Grid: WhatsApp Sessions & Campaign Scheduler */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ================= Left: WhatsApp Web session (5 cols) ================= */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-brand-indigo dark:text-indigo-400" />
              <span>WhatsApp Web Account</span>
            </h3>
            <button
              onClick={() => setTestSendModalOpen(true)}
              disabled={!isAdmin || activeSender?.status !== 'ready'}
              className="px-2.5 py-1 text-xs font-semibold text-brand-orange bg-brand-orange/10 hover:bg-brand-orange/20 rounded-lg transition-colors disabled:opacity-50"
            >
              <MessageSquareText className="mr-1 inline h-3 w-3" />
              Test message
            </button>
          </div>

          <div className="space-y-3">
            {senders.length > 0 ? (
              senders.map(sender => (
                <div
                  key={sender.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${sender.status === 'ready' ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 font-mono">
                        {sender.phoneNumber || 'WhatsApp Web not connected'}
                      </span>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${sender.status === 'ready' ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10' : 'text-amber-600 dark:text-amber-400 bg-amber-500/10'}`}>
                      {sender.status === 'ready'
                        ? 'Connected'
                        : sender.status === 'awaiting_scan'
                          ? 'Pairing in progress'
                          : sender.status === 'connecting'
                            ? 'Connecting'
                            : 'Not connected'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                    <span>Daily Cap Usage:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {sender.sentToday || 0} / {sender.dailyCap || 30} messages
                    </span>
                  </div>
                  {/* Meter */}
                  <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-brand-orange rounded-full"
                      style={{ width: `${Math.min(100, (((sender.sentToday || 0) / (sender.dailyCap || 30)) * 100))}%` }}
                    ></div>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-6 text-center text-xs text-slate-400 dark:text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
                <p className="font-semibold text-slate-600 dark:text-slate-400">No WhatsApp Web account is linked</p>
                <p>An administrator can link a device by QR code or phone-number pairing in Settings.</p>
              </div>
            )}
          </div>
        </div>

        {/* ================= Right: Scheduler & Delay Sliders (7 cols) ================= */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-card p-5 space-y-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-brand-orange" />
            <span>            Campaign Rate Limits</span>
          </h3>

          {/* Delay Range Slider */}
          <div className="space-y-2">
            <div className="flex justify-between items-center text-xs">
              <label className="font-semibold text-slate-700 dark:text-slate-300">
                Dispatch delay between messages:
              </label>
              <span className="font-mono font-bold text-brand-orange">
                {campaignSettings.minDelay}s - {campaignSettings.maxDelay}s
              </span>
            </div>
            <input
              type="range"
              min="45"
              max="90"
              step="5"
              value={campaignSettings.minDelay}
              onChange={e => setCampaignSettings(prev => ({ ...prev, minDelay: Number(e.target.value) }))}
              className="w-full accent-brand-orange"
            />
            <p className="text-[11px] text-slate-400">
              Configured interval between messages. It does not replace WhatsApp policy or consent requirements.
            </p>
          </div>

          {/* Daily Cap Slider */}
          <div className="space-y-2">
            <div className="flex justify-between items-center text-xs">
              <label className="font-semibold text-slate-700 dark:text-slate-300">
                Daily Send Cap per Phone Number:
              </label>
              <span className="font-mono font-bold text-brand-orange">
                {campaignSettings.dailyCap} sends / day
              </span>
            </div>
            <input
              type="range"
              min="10"
              max="30"
              step="5"
              value={campaignSettings.dailyCap}
              onChange={e => setCampaignSettings(prev => ({ ...prev, dailyCap: Number(e.target.value) }))}
              className="w-full accent-brand-orange"
            />
          </div>

          {/* Sending Window Hours */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                Operating Window (IST)
              </span>
              <span className="text-[11px] text-slate-400">
                Prevents outbound messaging outside business hours
              </span>
            </div>
            <span className="text-xs font-mono font-bold px-2.5 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-slate-700 dark:text-slate-300">
              10:00 AM - 07:00 PM IST
            </span>
          </div>
          <ConfirmationModal
            isOpen={confirmCampaignOpen}
            title="Start approved outreach?"
            message={`The server will send only saved, approved messages for leads with documented opt-in. It will enforce a maximum of ${campaignSettings.dailyCap} sends for this sender and the 10:00–19:00 India-time window.`}
            confirmText="Start Campaign"
            onConfirm={startCampaign}
            onCancel={() => setConfirmCampaignOpen(false)}
          />
        </div>
      </div>
    </div>
  );
}
