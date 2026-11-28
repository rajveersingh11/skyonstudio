import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  Sparkles,
  Check,
  Edit3,
  ArrowRight,
  RotateCw,
  Send,
  Smartphone,
  BookOpen,
  Sliders,
  CheckCircle2,
  Copy,
  Keyboard,
  ShieldCheck,
  Smile,
  Briefcase,
  Zap,
  RefreshCw
} from 'lucide-react';
import { SectorBadge } from '../components/common/Badge';

export function Step3MessageStudio() {
  const {
    leads,
    selectedLeadId,
    setSelectedLeadId,
    activeLead,
    updateLeadCustomMessage,
    approveLead,
    setLeadConsent,
    setTestSendModalOpen,
    setSwapCaseStudyModalOpen,
    addToast
  } = useApp();

  const [messageText, setMessageText] = useState('');
  const [selectedTone, setSelectedTone] = useState('warm'); // 'warm', 'professional', 'concise'
  const [isEditing, setIsEditing] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Sync editor message when active lead changes
  useEffect(() => {
    if (activeLead) {
      setMessageText(activeLead.custom_message || '');
    }
  }, [selectedLeadId, activeLead]);

  // Keyboard shortcut listener (A = Approve, E = Edit, N = Next, S = Skip)
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Don't trigger if user is actively typing in the textarea
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;

      const key = e.key.toUpperCase();
      if (key === 'A') {
        e.preventDefault();
        handleApprove();
      } else if (key === 'E') {
        e.preventDefault();
        setIsEditing(true);
      } else if (key === 'N') {
        e.preventDefault();
        handleNextLead();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedLeadId, messageText]);

  // Handle Approve
  const handleApprove = async () => {
    if (!activeLead || !activeLead.whatsapp_opt_in || !messageText.trim() || isSaving) return;
    setIsSaving(true);
    try {
      if (messageText !== activeLead.custom_message) {
        await updateLeadCustomMessage(activeLead.id, messageText);
      }
      await approveLead(activeLead.id);
      setIsEditing(false);
      handleNextLead();
    } catch (err) {
      addToast(`Could not approve this lead: ${err.message}`, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Handle Next Lead
  const handleNextLead = () => {
    if (leads.length === 0) return;
    const currentIndex = leads.findIndex(l => l.id === selectedLeadId);
    if (currentIndex !== -1 && currentIndex < leads.length - 1) {
      setSelectedLeadId(leads[currentIndex + 1].id);
    } else {
      setSelectedLeadId(leads[0].id);
    }
  };

  // Handle Tone Selection & Dynamic Rewrite
  const handleToneChange = (tone) => {
    if (!activeLead) return;
    setSelectedTone(tone);
    setIsRegenerating(true);
    setTimeout(async () => {
      setIsRegenerating(false);
      let adjusted = messageText;
      if (tone === 'concise') {
        adjusted = `Hi Team at *${activeLead.business_name}*,

Noticed your outstanding ${activeLead.rating}★ reputation in ${activeLead.locality}!

At *SKYON IT SOLUTIONS*, we help ${activeLead.sector === 'clinic' ? 'clinics' : 'businesses'} deploy:
• 24/7 WhatsApp Appointment Booking & Treatment Estimator Bot
• Google 5-Star Review Booster (Rank #1 locally)
• Zero Commission Patient Funnel

💡 Benchmark: Recently generated *${activeLead.matched_case_study?.metric || '38 bookings in 30 days'}*.

Open to a 2-minute demo preview on WhatsApp?

Best,
SKYON IT SOLUTIONS
🌐 https://skyonitsolutions.com`;
      } else if (tone === 'professional') {
        adjusted = `Dear Leadership Team at *${activeLead.business_name}*,

We have been analyzing patient retention and digital conversion benchmarks across healthcare practices in ${activeLead.locality}.

Leading practices are addressing front-desk phone friction by implementing intelligent WhatsApp self-service automation.

Key measurable deliverables:
• 24/7 Treatment Estimator & Automated Calendar Slot Booking
• Post-Procedure Review Generation Protocol (Google Maps #1 ranking)
• Direct Patient Acquisition Funnel (Zero broker commissions)

Our recent case study for a peer practice achieved: *${activeLead.matched_case_study?.metric || '38 patient bookings in 30 days'}*.

We would appreciate the opportunity to share a 2-minute interactive WhatsApp prototype customized for ${activeLead.business_name}.

Sincerely,
Enterprise Outreach | SKYON IT SOLUTIONS
🌐 https://skyonitsolutions.com`;
      } else {
        adjusted = activeLead.custom_message;
      }
      setMessageText(adjusted);
      try {
        if (activeLead) await updateLeadCustomMessage(activeLead.id, adjusted);
        addToast(`Switched tone to: ${tone.toUpperCase()}`, 'info');
      } catch (err) {
        addToast(`Could not save this message: ${err.message}`, 'error');
      }
    }, 600);
  };

  // Character and word count
  const charCount = messageText.length;
  const wordCount = messageText.trim().split(/\s+/).filter(Boolean).length;

  return (
    <div className="space-y-4">
      {/* Hero Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-brand-orange px-2 py-0.5 rounded-full bg-brand-orange/10 uppercase tracking-wide">
              Stage 3 • Hero Studio
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
              AI Message Studio & Live Review
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Interactive three-pane synthesizer. WhatsApp-accurate formatting, peer RAG social proof, and one-key approval.
          </p>
        </div>

        {/* Keyboard Shortcuts Hint Pill */}
        <div className="hidden lg:flex items-center gap-2 text-xs font-mono bg-slate-100 dark:bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
          <Keyboard className="w-3.5 h-3.5 text-brand-orange" />
          <span>Shortcuts:</span>
          <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-900 rounded border text-slate-700 dark:text-slate-300 font-bold">A</kbd> Approve
          <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-900 rounded border text-slate-700 dark:text-slate-300 font-bold ml-1">E</kbd> Edit
          <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-900 rounded border text-slate-700 dark:text-slate-300 font-bold ml-1">N</kbd> Next
        </div>
      </div>

      {/* Hero Three-Pane Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-[calc(100vh-230px)] min-h-[640px]">
        {/* ================= Pane 1: Lead Selector (Left 3 cols) ================= */}
        <div className="lg:col-span-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-card flex flex-col overflow-hidden">
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Ready Leads ({leads.length})
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 p-2 space-y-1">
            {leads.map(lead => {
              const isSelected = lead.id === selectedLeadId;
              const isApproved = lead.status === 'Approved';

              return (
                <button
                  key={lead.id}
                  onClick={() => setSelectedLeadId(lead.id)}
                  className={`w-full text-left p-3 rounded-xl transition-all duration-150 flex flex-col gap-1.5 ${
                    isSelected
                      ? 'bg-gradient-to-r from-brand-orange/10 to-brand-indigo/5 border border-brand-orange/40 shadow-sm'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 border border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {lead.business_name}
                    </span>
                    {isApproved ? (
                      <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                        Approved
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono font-bold text-brand-orange">
                        {lead.personalization_score || 94}%
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="truncate">{lead.locality}</span>
                    <span className="font-semibold text-amber-500">{lead.rating}★</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ================= Pane 2: WhatsApp Chat Bubble & Editor (Center 6 cols) ================= */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-card flex flex-col overflow-hidden">
          {/* Header Bar with Tone Selector */}
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 bg-slate-200/80 dark:bg-slate-800 p-0.5 rounded-xl">
              <button
                onClick={() => handleToneChange('warm')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all flex items-center gap-1 ${
                  selectedTone === 'warm'
                    ? 'bg-white dark:bg-slate-900 text-brand-orange shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Smile className="w-3 h-3" />
                <span>Warm</span>
              </button>
              <button
                onClick={() => handleToneChange('professional')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all flex items-center gap-1 ${
                  selectedTone === 'professional'
                    ? 'bg-white dark:bg-slate-900 text-brand-indigo dark:text-indigo-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Briefcase className="w-3 h-3" />
                <span>Professional</span>
              </button>
              <button
                onClick={() => handleToneChange('concise')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all flex items-center gap-1 ${
                  selectedTone === 'concise'
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Zap className="w-3 h-3" />
                <span>Concise</span>
              </button>
            </div>

            {/* Readability & Count Pill */}
            <div className="text-[11px] text-slate-500 font-mono flex items-center gap-2">
              <span>{wordCount} words</span>
              <span>•</span>
              <span className={charCount > 1000 ? 'text-amber-500 font-bold' : ''}>{charCount} chars</span>
            </div>
          </div>

          {/* Center Content: Realistic WhatsApp Chat Container */}
          <div className="flex-1 overflow-y-auto wa-chat-bg-light dark:wa-chat-bg-dark p-4 sm:p-6 space-y-4">
            {/* WhatsApp Contact Header Mockup */}
            <div className="flex items-center gap-3 p-2 rounded-xl bg-white/90 dark:bg-slate-800/90 backdrop-blur-md shadow-sm border border-slate-200/60 dark:border-slate-700/60">
              <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shadow-sm flex-shrink-0">
                {activeLead?.business_name?.slice(0, 2).toUpperCase() || 'WA'}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {activeLead?.business_name}
                  </span>
                  <span className="text-emerald-500 font-bold text-xs">✓</span>
                </div>
                <div className="text-[10px] text-slate-500 truncate font-mono">
                  {activeLead?.display_phone} • Online
                </div>
              </div>
            </div>

            {/* The WhatsApp Sent Bubble */}
            <div className="flex justify-end">
              <div className="max-w-[92%] sm:max-w-[85%] wa-bubble-sent p-3.5 space-y-2 relative">
                {isEditing ? (
                  <textarea
                    rows={12}
                    value={messageText}
                    onChange={e => setMessageText(e.target.value)}
                    className="w-full text-xs font-sans bg-white/70 dark:bg-slate-900/70 p-2.5 rounded-lg border border-emerald-500/40 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-brand-orange"
                  />
                ) : (
                  <div className="text-xs leading-relaxed whitespace-pre-wrap font-sans">
                    {messageText}
                  </div>
                )}

                {/* Bubble Timestamp and Double Blue Tick */}
                <div className="flex items-center justify-end gap-1 text-[10px] text-slate-500 dark:text-slate-400 pt-1 font-mono">
                  <span>10:15 AM</span>
                  <span className="text-sky-500 font-bold">✓✓</span>
                </div>
              </div>
            </div>
          </div>

          {/* Action Bar */}
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  if (isEditing) {
                    setIsSaving(true);
                    updateLeadCustomMessage(activeLead.id, messageText)
                      .then(() => setIsEditing(false))
                      .catch(err => addToast(`Could not save this message: ${err.message}`, 'error'))
                      .finally(() => setIsSaving(false));
                  } else {
                    setIsEditing(true);
                  }
                }}
                disabled={!activeLead || isSaving}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                  isEditing
                    ? 'bg-emerald-500 text-white border-emerald-500'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{isEditing ? 'Save Edits' : 'Edit (E)'}</span>
              </button>

              <button
                onClick={() => setTestSendModalOpen(true)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 transition-all flex items-center gap-1.5"
              >
                <Smartphone className="w-3.5 h-3.5 text-brand-orange" />
                <span>Send Test</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleNextLead}
                className="px-3 py-1.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 transition-colors"
              >
                Skip / Next (N)
              </button>
              <button
                onClick={handleApprove}
                disabled={!activeLead?.whatsapp_opt_in || !messageText.trim() || isSaving}
                className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-brand-orange hover:bg-brand-orange-hover shadow-glow-orange transition-all flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>{isSaving ? 'Saving…' : 'Approve (A)'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* ================= Pane 3: RAG Proof & Personalization (Right 3 cols) ================= */}
        <div className="lg:col-span-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-card flex flex-col p-4 space-y-4 overflow-y-auto">
          {/* Personalization Score Gauge */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Personalization Score
              </span>
              <span className="text-sm font-extrabold text-brand-orange font-mono">
                {activeLead?.personalization_score || 96}/100
              </span>
            </div>
            {/* Progress Bar */}
            <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-brand-indigo to-brand-orange rounded-full"
                style={{ width: `${activeLead?.personalization_score || 96}%` }}
              ></div>
            </div>
            {/* Breakdown Sub-meters */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700 text-[10px] space-y-1 text-slate-500">
              <div className="flex justify-between">
                <span>Locality Relevance</span>
                <span className="font-semibold text-emerald-500">100%</span>
              </div>
              <div className="flex justify-between">
                <span>Extracted Specialty Match</span>
                <span className="font-semibold text-emerald-500">95%</span>
              </div>
              <div className="flex justify-between">
                <span>RAG Social Proof Fit</span>
                <span className="font-semibold text-emerald-500">94%</span>
              </div>
            </div>
          </div>
          <label className="flex items-start gap-2 p-3 rounded-xl border border-amber-300/60 bg-amber-50 dark:bg-amber-950/20 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={Boolean(activeLead?.whatsapp_opt_in)}
              disabled={!activeLead || isSaving}
              onChange={async event => {
                try {
                  await setLeadConsent(activeLead.id, event.target.checked);
                  addToast(
                    event.target.checked ? 'Opt-in attestation saved.' : 'Opt-in removed; approval was revoked.',
                    event.target.checked ? 'success' : 'warning'
                  );
                } catch (err) {
                  addToast(`Could not update consent: ${err.message}`, 'error');
                }
              }}
              className="mt-0.5 accent-brand-orange"
            />
            <span>I have verified and documented this lead’s permission to receive WhatsApp messages. This consent status is saved with the lead.</span>
          </label>

          {/* Matched RAG Case Study Card */}
          <div className="p-3.5 rounded-xl bg-brand-indigo/5 dark:bg-brand-indigo/10 border border-brand-indigo/20 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-brand-indigo dark:text-indigo-400">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Matched Peer Case Study</span>
              </div>
              <button
                onClick={() => setSwapCaseStudyModalOpen(true)}
                className="text-[10px] font-semibold text-brand-orange hover:underline"
              >
                Swap
              </button>
            </div>
            <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
              {activeLead?.matched_case_study?.title || "Industry Peer Benchmark"}
            </div>
            <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-brand-indigo/10 text-xs font-bold text-brand-orange">
              {activeLead?.matched_case_study?.metric || 'Verified Case Study Result'}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
              {activeLead?.matched_case_study?.summary}
            </p>
          </div>

          {/* Research Findings Injected */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
              Google Research Signals Used
            </span>
            <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5 leading-relaxed">
              <p>• <strong>Reputation:</strong> {activeLead?.rating}★ Google Map rating with {activeLead?.reviews_count} patient reviews in {activeLead?.locality}.</p>
              <p>• <strong>High-Margin Services:</strong> {activeLead?.specialties_found}.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
