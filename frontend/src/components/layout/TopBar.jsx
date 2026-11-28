import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Search,
  Moon,
  Sun,
  Smartphone,
  Bell,
  Sparkles,
  LogOut
} from 'lucide-react';

export function TopBar() {
  const {
    theme,
    toggleTheme,
    isSidebarCollapsed,
    setIsSearchOpen,
    activeSender,
    setCurrentView,
    leads,
    currentView,
    user,
    onLogout
  } = useApp();

  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const notifications = [
    {
      id: 1,
      title: 'Database Synchronized',
      body: `${leads.length} leads indexed from SQLite data/skyon.db.`,
      time: 'Live',
      unread: false
    },
    {
      id: 2,
      title: 'WhatsApp Web session',
      body: activeSender?.status === 'ready' ? `Linked as ${activeSender.phoneNumber || activeSender.senderId}.` : 'An administrator needs to link a WhatsApp device in settings.',
      time: 'Status',
      unread: activeSender?.status !== 'ready'
    }
  ];

  return (
    <header
      className={`fixed top-0 right-0 z-20 h-16 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-6 transition-all duration-300 ${
        isSidebarCollapsed ? 'left-20' : 'left-64'
      }`}
    >
      {/* Left: Quick Search Trigger & Breadcrumb */}
      <div className="flex items-center gap-4 flex-1 max-w-md">
        <button
          onClick={() => setIsSearchOpen(true)}
          className="w-full flex items-center justify-between px-3.5 py-2 text-sm text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700/60 transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <Search className="w-4 h-4 text-slate-400" />
            <span className="truncate">Search leads, clinics, case studies...</span>
          </div>
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono font-medium text-slate-500 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md shadow-sm">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-3">
        {/* WhatsApp Sender Connection Pill */}
        <div className="relative group">
          <button
            onClick={() => activeSender?.status !== 'ready' && setCurrentView('settings')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-all duration-150 ${
              activeSender?.status === 'ready'
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/20'
            }`}
          >
            <span className="relative flex h-2 w-2">
              <span
                className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                  activeSender?.status === 'ready' ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              ></span>
              <span
                className={`relative inline-flex rounded-full h-2 w-2 ${
                  activeSender?.status === 'ready' ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              ></span>
            </span>
            <Smartphone className="w-3.5 h-3.5" />
            <span className="hidden md:inline font-mono">
              {activeSender?.phoneNumber || activeSender?.senderId || 'Not configured'}
            </span>
            <span className="font-semibold">
              {activeSender?.status === 'ready'
                ? 'Connected'
                : activeSender?.status === 'connecting'
                  ? 'Connecting'
                  : 'Link Device'}
            </span>
          </button>
        </div>

        {/* AI Model Status Badge */}
        <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-brand-indigo/10 text-brand-indigo dark:text-indigo-400 border border-brand-indigo/20">
          <Sparkles className="w-3.5 h-3.5 text-brand-orange" />
          <span>AI Research</span>
        </div>

        {/* Notifications Popover */}
        <div className="relative">
          <button
            onClick={() => setNotificationsOpen(prev => !prev)}
            className="relative p-2 rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Notifications"
          >
            <Bell className="w-5 h-5" />
            {notifications.some(n => n.unread) && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-brand-orange"></span>
            )}
          </button>

          {notificationsOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-4 space-y-3 z-50 animate-fade-in">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Notifications
                </span>
                <span className="text-[10px] text-brand-orange font-bold px-2 py-0.5 rounded-full bg-brand-orange/10">
                  {notifications.filter(n => n.unread).length} New
                </span>
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {notifications.map(n => (
                  <div
                    key={n.id}
                    className={`p-2.5 rounded-xl text-xs transition-colors ${
                      n.unread
                        ? 'bg-brand-orange/5 border border-brand-orange/20'
                        : 'bg-slate-50 dark:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-200">
                      <span>{n.title}</span>
                      <span className="text-[10px] text-slate-600 dark:text-slate-400 font-normal">{n.time}</span>
                    </div>
                    <p className="text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                      {n.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Theme Toggle Button */}
        <button
          onClick={toggleTheme}
          className="p-2 rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
        >
          {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5 text-amber-400" />}
        </button>
        <button
          onClick={onLogout}
          className="flex items-center gap-1.5 rounded-xl p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          title={`Sign out ${user?.email || ''}`}
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden xl:inline text-xs">Sign out</span>
        </button>
      </div>
    </header>
  );
}
