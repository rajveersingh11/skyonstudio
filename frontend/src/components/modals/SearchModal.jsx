import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Search, X, ArrowRight, Building, BookOpen, Smartphone, Sparkles, Send } from 'lucide-react';

export function SearchModal() {
  const { isSearchOpen, setIsSearchOpen, leads, caseStudies, setCurrentView, setSelectedLeadId } = useApp();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isSearchOpen) setQuery('');
  }, [isSearchOpen]);

  if (!isSearchOpen) return null;

  const filteredLeads = query.trim()
    ? leads.filter(l =>
        l.business_name.toLowerCase().includes(query.toLowerCase()) ||
        l.locality.toLowerCase().includes(query.toLowerCase()) ||
        l.sector.toLowerCase().includes(query.toLowerCase())
      )
    : leads.slice(0, 4);

  const filteredCaseStudies = query.trim()
    ? caseStudies.filter(c =>
        c.title.toLowerCase().includes(query.toLowerCase()) ||
        c.tags.some(t => t.toLowerCase().includes(query.toLowerCase()))
      )
    : caseStudies.slice(0, 3);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-xl w-full shadow-2xl overflow-hidden">
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-5 h-5 text-slate-400" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Type business name, locality, or case study keyword..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
          />
          <button
            onClick={() => setIsSearchOpen(false)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-96 overflow-y-auto p-4 space-y-4">
          {/* Quick Screen Navigation */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
              Quick Navigation
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setCurrentView('step3');
                  setIsSearchOpen(false);
                }}
                className="flex items-center gap-2 p-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
              >
                <Sparkles className="w-4 h-4 text-brand-orange" />
                <span>AI Message Studio</span>
              </button>
              <button
                onClick={() => {
                  setCurrentView('step4');
                  setIsSearchOpen(false);
                }}
                className="flex items-center gap-2 p-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
              >
                <Send className="w-4 h-4 text-sky-500" />
                <span>Safe Sending & Dispatch</span>
              </button>
            </div>
          </div>

          {/* Leads Matches */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
              Business Leads ({filteredLeads.length})
            </div>
            <div className="space-y-1">
              {filteredLeads.map(lead => (
                <button
                  key={lead.id}
                  onClick={() => {
                    setSelectedLeadId(lead.id);
                    setCurrentView('step3');
                    setIsSearchOpen(false);
                  }}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Building className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    <div className="truncate">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {lead.business_name}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                        {lead.locality} • {lead.rating}★
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
                </button>
              ))}
            </div>
          </div>

          {/* Case Studies */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
              RAG Case Studies
            </div>
            <div className="space-y-1">
              {filteredCaseStudies.map(cs => (
                <button
                  key={cs.id}
                  onClick={() => {
                    setCurrentView('rag');
                    setIsSearchOpen(false);
                  }}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BookOpen className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                    <div className="truncate">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {cs.title}
                      </div>
                      <div className="text-[11px] text-brand-orange truncate font-medium">
                        {cs.metric_badge}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
