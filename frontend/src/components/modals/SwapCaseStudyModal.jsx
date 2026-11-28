import React from 'react';
import { useApp } from '../../context/AppContext';
import { X, BookOpen, Check, ArrowRight } from 'lucide-react';
import { SectorBadge } from '../common/Badge';

export function SwapCaseStudyModal() {
  const { swapCaseStudyModalOpen, setSwapCaseStudyModalOpen, caseStudies, activeLead, swapLeadCaseStudy } = useApp();

  if (!swapCaseStudyModalOpen || !activeLead) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-brand-indigo dark:text-indigo-400" />
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-slate-100 text-sm sm:text-base">
                Swap RAG Case Study
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Choose an alternative high-converting peer proof for {activeLead.business_name}
              </p>
            </div>
          </div>
          <button
            onClick={() => setSwapCaseStudyModalOpen(false)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {caseStudies.map(cs => {
            const isCurrentlySelected = activeLead.matched_case_study?.id === cs.id;

            return (
              <div
                key={cs.id}
                onClick={() => swapLeadCaseStudy(activeLead.id, cs.id)}
                className={`p-4 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-4 ${
                  isCurrentlySelected
                    ? 'border-brand-orange bg-brand-orange/5 dark:bg-brand-orange/10 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <SectorBadge sector={cs.sector} size="xs" />
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {cs.title}
                    </span>
                  </div>
                  <div className="inline-block px-2 py-0.5 rounded text-[11px] font-bold text-brand-orange bg-brand-orange/10">
                    {cs.metric_badge}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {cs.summary}
                  </p>
                </div>
                {isCurrentlySelected ? (
                  <span className="w-6 h-6 rounded-full bg-brand-orange text-white flex items-center justify-center flex-shrink-0">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                ) : (
                  <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center flex-shrink-0 hover:bg-brand-orange hover:text-white transition-colors">
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
