import React from 'react';
import { useApp } from '../../context/AppContext';
import { UploadCloud, Globe2, Sparkles, Send, CheckCircle2 } from 'lucide-react';

export function PipelineStepper() {
  const { currentView, setCurrentView } = useApp();

  const steps = [
    {
      id: 'step1',
      number: '1',
      title: 'Ingest & Classify',
      subtitle: 'CSV cleaning & sector tags',
      icon: UploadCloud,
      count: '1,102 valid'
    },
    {
      id: 'step2',
      number: '2',
      title: 'Live Web Research',
      subtitle: 'Chrome & review insights',
      icon: Globe2,
      count: 'Zero API cost'
    },
    {
      id: 'step3',
      number: '3',
      title: 'AI Message Studio',
      subtitle: 'Personalized pitch synthesis',
      icon: Sparkles,
      count: '842 drafted'
    },
    {
      id: 'step4',
      number: '4',
      title: 'Campaigns & Safe Send',
      subtitle: '45-90s delays & daily caps',
      icon: Send,
      count: '24/30 today'
    }
  ];

  // Determine which step is currently active
  const activeIndex = steps.findIndex(s => s.id === currentView);

  return (
    <div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 shadow-card mb-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {steps.map((step, index) => {
          const Icon = step.icon;
          const isActive = currentView === step.id;
          const isPassed = activeIndex > index;

          return (
            <button
              key={step.id}
              onClick={() => setCurrentView(step.id)}
              className={`flex items-center gap-3 p-2.5 rounded-xl text-left transition-all duration-200 ${
                isActive
                  ? 'bg-gradient-to-r from-brand-orange/10 to-brand-indigo/5 border border-brand-orange/40 shadow-sm'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs flex-shrink-0 transition-colors ${
                  isActive
                    ? 'bg-brand-orange text-white shadow-glow-orange'
                    : isPassed
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}
              >
                {isPassed ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> : <Icon className="w-4 h-4" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-bold truncate ${
                      isActive
                        ? 'text-brand-orange'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {step.title}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
                  <span className="truncate">{step.subtitle}</span>
                  <span className="font-semibold text-[10px] px-1.5 py-0.2 bg-slate-100 dark:bg-slate-800 rounded text-slate-600 dark:text-slate-400 ml-1">
                    {step.count}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
