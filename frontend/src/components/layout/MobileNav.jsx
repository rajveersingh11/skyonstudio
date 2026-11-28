import React from 'react';
import { useApp } from '../../context/AppContext';
import { LayoutDashboard, UploadCloud, Globe2, Sparkles, Send, Users } from 'lucide-react';

export function MobileNav() {
  const { currentView, setCurrentView } = useApp();

  const items = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'step1', label: 'Ingest', icon: UploadCloud },
    { id: 'step2', label: 'Research', icon: Globe2 },
    { id: 'step3', label: 'Studio', icon: Sparkles },
    { id: 'step4', label: 'Send', icon: Send },
    { id: 'leads', label: 'Inbox', icon: Users },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 flex items-center justify-around p-2">
      {items.map(item => {
        const Icon = item.icon;
        const isActive = currentView === item.id;

        return (
          <button
            key={item.id}
            onClick={() => setCurrentView(item.id)}
            className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl text-[10px] font-medium transition-colors ${
              isActive
                ? 'text-brand-orange font-bold'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Icon className={`w-5 h-5 mb-0.5 ${isActive ? 'text-brand-orange' : 'text-slate-400'}`} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
