import React from 'react';

export const SECTOR_CONFIG = {
  clinic: {
    label: 'Clinics & Health',
    icon: '🩺',
    badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    color: '#10b981'
  },
  realestate: {
    label: 'Real Estate',
    icon: '🏢',
    badgeClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20',
    color: '#0ea5e9'
  },
  jewellery: {
    label: 'Jewellery & Solitaires',
    icon: '💎',
    badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    color: '#f59e0b'
  },
  salon_spa: {
    label: 'Salon & Spa',
    icon: '💇',
    badgeClass: 'bg-pink-500/10 text-pink-600 dark:text-pink-400 border-pink-500/20',
    color: '#ec4899'
  },
  fitness: {
    label: 'Fitness & Gyms',
    icon: '🏋️',
    badgeClass: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20',
    color: '#f97316'
  },
  general: {
    label: 'General B2B',
    icon: '💼',
    badgeClass: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
    color: '#64748b'
  }
};

export function SectorBadge({ sector, showIcon = true, size = 'sm' }) {
  const config = SECTOR_CONFIG[sector] || SECTOR_CONFIG.general;
  const sizeClasses = size === 'xs' ? 'text-[11px] px-2 py-0.5' : 'text-xs px-2.5 py-1';

  return (
    <span className={`inline-flex items-center gap-1.5 font-medium rounded-full border ${config.badgeClass} ${sizeClasses}`}>
      {showIcon && <span>{config.icon}</span>}
      <span>{config.label}</span>
    </span>
  );
}

export function StatusBadge({ status, size = 'sm' }) {
  let style = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700';
  let dotColor = 'bg-slate-400';

  switch (status?.toLowerCase()) {
    case 'researched':
      style = 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
      dotColor = 'bg-indigo-500';
      break;
    case 'drafted':
      style = 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300 border-orange-200 dark:border-orange-800';
      dotColor = 'bg-brand-orange';
      break;
    case 'approved':
      style = 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      dotColor = 'bg-emerald-500';
      break;
    case 'sent':
      style = 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 border-sky-200 dark:border-sky-800';
      dotColor = 'bg-sky-500';
      break;
    case 'replied':
      style = 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-800';
      dotColor = 'bg-teal-500';
      break;
    case 'booked':
      style = 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      dotColor = 'bg-amber-500';
      break;
    case 'failed':
      style = 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800';
      dotColor = 'bg-rose-500';
      break;
    default:
      break;
  }

  const sizeClasses = size === 'xs' ? 'text-[11px] px-2 py-0.5' : 'text-xs px-2.5 py-0.5';

  return (
    <span className={`inline-flex items-center gap-1.5 font-medium rounded-full border ${style} ${sizeClasses}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`}></span>
      <span>{status}</span>
    </span>
  );
}
