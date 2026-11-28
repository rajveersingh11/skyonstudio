import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import {
  Globe2,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Search,
  Zap,
  ArrowRight
} from 'lucide-react';
import { SectorBadge } from '../components/common/Badge';

export function Step2LiveResearch() {
  const { leads, isResearching, setIsResearching, setCurrentView, addToast } = useApp();
  const [expandedRowId, setExpandedRowId] = useState(null);
  const [search, setSearch] = useState('');

  const toggleResearch = async () => {
    if (!isResearching) {
      try {
        const result = await api.startResearch({ limit: 10, engine: 'chrome' });
        setIsResearching(Boolean(result.started));
        addToast(result.message, result.started ? 'success' : 'info');
      } catch (err) {
        setIsResearching(false);
        addToast(`Failed to start research: ${err.message}`, 'error');
      }
    } else {
      try {
        await api.stopResearch();
        setIsResearching(false);
        addToast('Research stop requested.', 'warning');
      } catch (err) {
        addToast(`Could not stop research: ${err.message}`, 'error');
      }
    }
  };

  const handleRetryFailed = async () => {
    try {
      const result = await api.startResearch({ limit: 10, engine: 'chrome' });
      setIsResearching(Boolean(result.started));
      addToast(result.message, result.started ? 'success' : 'info');
    } catch (err) {
      addToast(`Could not retry research: ${err.message}`, 'error');
    }
  };

  const researchedCount = leads.filter(lead => Boolean(lead.custom_message?.trim())).length;
  const progressPercent = leads.length ? Math.round((researchedCount / leads.length) * 100) : 0;
  const unresearchedCount = leads.length - researchedCount;
  const filteredLeads = leads.filter(lead => {
    if (!search.trim()) return true;
    const query = search.toLowerCase();
    return (lead.business_name || '').toLowerCase().includes(query) ||
      (lead.specialties_found || '').toLowerCase().includes(query);
  });

  return (
    <div className="space-y-6">
      {/* Title & Stage Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-brand-orange px-2 py-0.5 rounded-full bg-brand-orange/10 uppercase tracking-wide">
              Pipeline Stage 2
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
              Live Web Research & Specialty Extraction
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Searches indexed web results for business information. Confirm sourced findings before using them in outreach.
          </p>
        </div>

        <button
          onClick={() => {
            setCurrentView('step3');
            addToast('Proceeding to Step 3: AI Message Studio', 'info');
          }}
          className="px-4 py-2 bg-brand-orange hover:bg-brand-orange-hover text-white text-xs sm:text-sm font-semibold rounded-xl shadow-card transition-all flex items-center gap-2 self-start sm:self-auto"
        >
          <span>Open AI Message Studio</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Headless Chrome Browser Status Banner */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-brand-indigo to-emerald-500 text-white flex items-center justify-center font-bold text-xl shadow-glow-indigo flex-shrink-0">
            🌐
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Headless Chrome Browser Engine
              </h3>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                Web Search
              </span>
              {isResearching && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-brand-orange animate-pulse">
                  <span className="w-2 h-2 rounded-full bg-brand-orange"></span>
                  Active Scraping
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Browser-based web search is used for discovery. Gemini synthesis may incur API charges when configured.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={toggleResearch}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shadow-sm ${
              isResearching
                ? 'bg-amber-500 hover:bg-amber-600 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            {isResearching ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{isResearching ? 'Pause Research' : 'Start Research Batch'}</span>
          </button>
          <button
            onClick={handleRetryFailed}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-colors flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry Unresearched ({unresearchedCount})</span>
          </button>
        </div>
      </div>

      {/* Real-Time Progress Bar */}
      <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Research Queue Progress:
            </span>
            <span className="text-slate-500">{researchedCount.toLocaleString()} of {leads.length.toLocaleString()} leads researched</span>
          </div>
          <span className="font-bold text-brand-orange font-mono">{progressPercent}%</span>
        </div>
        <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-brand-indigo via-brand-orange to-emerald-500 rounded-full transition-all duration-500" style={{ width: `${progressPercent}%` }}></div>
        </div>
      </div>

      {/* Research Queue & Accordion Discovery Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-card overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Real-Time Discovered Business Queue
          </h2>
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search business or specialty..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
            />
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {filteredLeads.map(lead => {
            const isExpanded = expandedRowId === lead.id;
            const isResearched = Boolean(lead.custom_message?.trim());
            const statusLabel = isResearched
              ? 'Researched'
              : (lead.research_status === 'searching' ? 'Searching' : 'Queued');

            return (
              <div key={lead.id} className="transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                {/* Main Row Header */}
                <div
                  onClick={() => setExpandedRowId(isExpanded ? null : lead.id)}
                  className="p-4 flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 text-center text-xs text-slate-400 font-mono">
                      #{lead.id}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {lead.business_name}
                        </span>
                        <SectorBadge sector={lead.sector} size="xs" />
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                        <span>{lead.locality}</span>
                        <span>•</span>
                        <span className="font-semibold text-amber-500">{lead.rating}★</span>
                        <span>({lead.reviews_count} reviews)</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${
                      isResearched
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : (lead.research_status === 'searching' ? 'bg-amber-500/10 text-amber-600' : 'bg-slate-100 text-slate-600')
                    }`}>
                      {isResearched ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Globe2 className="w-3.5 h-3.5" />}
                      <span>{statusLabel}</span>
                    </span>
                    <button className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Expanded Discovered Data Panel */}
                {isExpanded && (
                  <div className="px-6 pb-5 pt-1 bg-slate-50/80 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 text-xs space-y-3 animate-fade-in">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Website & Discovered Meta */}
                      <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700/80">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 block mb-1">
                          Website & Google Maps
                        </span>
                        <a
                          href={lead.website || undefined}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-brand-indigo dark:text-indigo-400 hover:underline flex items-center gap-1 truncate"
                        >
                          <span>{lead.website || 'No website found'}</span>
                          <ExternalLink className="w-3 h-3 flex-shrink-0" />
                        </a>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Verified address: {lead.address}
                        </p>
                      </div>

                      {/* Extracted Specialties */}
                      <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700/80 md:col-span-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 block mb-1.5">
                          Extracted Specialties & High-Intent Services
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {(lead.specialties_found || '').split(',').filter(Boolean).map((spec, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-brand-orange/10 text-brand-orange border border-brand-orange/20"
                            >
                              {spec.trim()}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Google Research Summary */}
                    <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700/80">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 block mb-1">
                        Brand Persona & Sentiment Finding
                      </span>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {lead.brand_persona || lead.research_notes || 'Research has not produced a business profile yet.'}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
