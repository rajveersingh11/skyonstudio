import React from 'react';
import { useApp } from '../../context/AppContext';
import {
  LayoutDashboard,
  UploadCloud,
  Globe2,
  Sparkles,
  Send,
  Users,
  BookOpen,
  Settings,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  ExternalLink
} from 'lucide-react';

export function Sidebar() {
  const {
    currentView,
    setCurrentView,
    isSidebarCollapsed,
    setIsSidebarCollapsed,
    leads,
    activeSender,
    caseStudies,
    metrics,
    user
  } = useApp();

  const navItems = [
    {
      id: 'dashboard',
      label: 'Overview',
      icon: LayoutDashboard,
      badge: null,
      section: 'main'
    },
    {
      id: 'step1',
      label: '1. Ingest & Classify',
      icon: UploadCloud,
      badge: `${leads.length}`,
      badgeColor: 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
      section: 'pipeline'
    },
    {
      id: 'step2',
      label: '2. Live Web Research',
      icon: Globe2,
      badge: 'Web Search',
      badgeColor: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      section: 'pipeline'
    },
    {
      id: 'step3',
      label: '3. AI Message Studio',
      icon: Sparkles,
      badge: `${metrics.messages_drafted || 0} drafts`,
      badgeColor: 'bg-brand-orange/10 text-brand-orange',
      section: 'pipeline'
    },
    {
      id: 'step4',
      label: '4. Safe Sending',
      icon: Send,
      badge: `${activeSender?.sentToday || 0}/${activeSender?.dailyCap || 30}`,
      badgeColor: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
      section: 'pipeline'
    },
    {
      id: 'leads',
      label: 'Leads & Inbox',
      icon: Users,
      badge: null,
      section: 'management'
    },
    {
      id: 'rag',
      label: 'RAG Knowledge Base',
      icon: BookOpen,
      badge: `${caseStudies.length}`,
      badgeColor: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
      section: 'management'
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      badge: null,
      section: 'system'
    }
  ];

  return (
    <aside
      className={`fixed top-0 left-0 bottom-0 z-30 flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-all duration-300 ease-in-out ${
        isSidebarCollapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-4 border-b border-slate-200 dark:border-slate-800">
        <div
          onClick={() => setCurrentView('dashboard')}
          className="flex items-center gap-3 cursor-pointer overflow-hidden"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-indigo to-brand-orange flex items-center justify-center text-white font-bold text-xl shadow-glow-orange flex-shrink-0">
            🚀
          </div>
          {!isSidebarCollapsed && (
            <div className="flex flex-col min-w-0">
              <span className="font-extrabold text-sm tracking-tight bg-gradient-to-r from-brand-indigo to-brand-orange bg-clip-text text-transparent truncate">
                SKYON STUDIO
              </span>
              <span className="text-[10px] text-slate-600 dark:text-slate-400 font-medium truncate">
                WhatsApp AI Outreach
              </span>
            </div>
          )}
        </div>
        <button
          onClick={() => setIsSidebarCollapsed(prev => !prev)}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isSidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-6">
        {/* Pipeline Workflow Group */}
        <div>
          {!isSidebarCollapsed && (
            <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Outreach Pipeline
            </div>
          )}
          <nav className="space-y-1">
            {navItems.map(item => {
              const Icon = item.icon;
              const isActive = currentView === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => setCurrentView(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-gradient-to-r from-brand-orange to-brand-orange-hover text-white shadow-card'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/70 dark:hover:bg-slate-800/60'
                  }`}
                  title={isSidebarCollapsed ? item.label : undefined}
                >
                  <Icon className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-white' : 'text-slate-500 dark:text-slate-400'}`} />
                  {!isSidebarCollapsed && (
                    <div className="flex-1 flex items-center justify-between min-w-0">
                      <span className="truncate">{item.label}</span>
                      {item.badge && (
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full truncate ${
                            isActive ? 'bg-white/20 text-white' : item.badgeColor
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Human-in-control Safety Badge */}
      {!isSidebarCollapsed && (
        <div className="p-3 mx-3 mb-3 rounded-xl bg-gradient-to-br from-indigo-50 to-orange-50 dark:from-slate-800/80 dark:to-slate-800/40 border border-brand-indigo/10 dark:border-slate-700">
          <div className="flex items-center gap-2 text-xs font-semibold text-brand-indigo dark:text-indigo-400 mb-1">
            <ShieldCheck className="w-4 h-4 text-brand-orange" />
            <span>Human In Control</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
            Nothing is sent to WhatsApp without your explicit review and approval.
          </p>
        </div>
      )}

      {/* User & Workspace Footer */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-brand-indigo/10 text-brand-indigo dark:text-indigo-400 border border-brand-indigo/20 flex items-center justify-center font-bold text-xs flex-shrink-0">
          SK
        </div>
        {!isSidebarCollapsed && (
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
              {user?.displayName || user?.email || 'Team member'}
            </div>
            <div className="text-[10px] text-slate-600 dark:text-slate-400 truncate">
              {user?.role === 'admin' ? 'Administrator' : 'Agent'}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
