import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  Users,
  Globe2,
  Sparkles,
  Send,
  MessageSquare,
  CalendarCheck,
  TrendingUp,
  ShieldCheck,
  ArrowRight,
  Activity,
  Flame,
  CheckCircle2
} from 'lucide-react';
import { SectorBadge } from '../components/common/Badge';

export function DashboardOverview() {
  const { metrics, setCurrentView, leads, activeSender, activity } = useApp();
  const [selectedSector, setSelectedSector] = useState(null);
  const industrySegments = [];
  let industryOffset = 0;
  for (const item of metrics.industry_breakdown) {
    const percent = Number(item.percent) || 0;
    if (percent > 0) {
      industrySegments.push(`${item.color} ${industryOffset}% ${industryOffset + percent}%`);
      industryOffset += percent;
    }
  }
  const industryGradient = industrySegments.length
    ? `conic-gradient(${industrySegments.join(', ')})`
    : 'conic-gradient(#e2e8f0 0% 100%)';

  const kpis = [
    {
      label: 'Leads Ingested',
      val: metrics.ingested.toLocaleString(),
      change: 'Across 4 business sectors',
      isPos: true,
      icon: Users,
      color: 'from-blue-500/10 to-indigo-500/10 text-brand-indigo dark:text-indigo-400'
    },
    {
      label: 'Web Researched',
      val: metrics.researched.toLocaleString(),
      change: `${metrics.ingested > 0 ? Math.round((metrics.researched / metrics.ingested) * 100) : 0}% analyzed`,
      isPos: true,
      icon: Globe2,
      color: 'from-emerald-500/10 to-teal-500/10 text-emerald-600 dark:text-emerald-400'
    },
    {
      label: 'Messages Drafted',
      val: metrics.messages_drafted.toLocaleString(),
      change: `${metrics.approved_for_sending} approved`,
      isPos: true,
      icon: Sparkles,
      color: 'from-amber-500/10 to-orange-500/10 text-brand-orange'
    },
    {
      label: 'Sent Today (Daily Cap)',
      val: `${activeSender?.sentToday ?? metrics.sent_today ?? 0} / ${activeSender?.dailyCap || 30}`,
      change: activeSender ? 'Active sender limit' : 'No active sender',
      isPos: true,
      icon: Send,
      color: 'from-sky-500/10 to-blue-500/10 text-sky-600 dark:text-sky-400'
    },
    {
      label: 'Replies Received',
      val: (metrics.replies_count || 0).toString(),
      change: `${metrics.replies_count || 0} received`,
      isPos: true,
      icon: MessageSquare,
      color: 'from-purple-500/10 to-pink-500/10 text-purple-600 dark:text-purple-400'
    },
    {
      label: 'Appointments Booked',
      val: (metrics.appointments_booked || 0).toString(),
      change: `${metrics.appointments_booked || 0} booked`,
      isPos: true,
      icon: CalendarCheck,
      color: 'from-emerald-500/10 to-green-500/10 text-emerald-600 dark:text-emerald-400'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-brand-indigo via-slate-900 to-slate-950 text-white shadow-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-gradient-to-l from-brand-orange/20 to-transparent pointer-events-none"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-brand-orange backdrop-blur-md mb-2">
              <Flame className="w-3.5 h-3.5" />
              <span>SKYON Lead Intelligence Studio</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight">
              Welcome back, Delhi NCR Growth Team
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              {metrics.ingested} leads are loaded and {metrics.researched} have saved research. Browser search and optional Gemini synthesis are reported separately in the research workflow.
            </p>
          </div>

          <div className="flex gap-2.5 self-start md:self-auto">
            <button
              onClick={() => setCurrentView('step3')}
              className="px-4 py-2.5 bg-gradient-to-r from-brand-orange to-brand-orange-hover text-white text-xs sm:text-sm font-bold rounded-xl shadow-glow-orange hover:shadow-lg transition-all flex items-center gap-2"
            >
              <span>Review Hero Studio</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 6 KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div
              key={idx}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-card flex flex-col justify-between hover:border-brand-orange/40 transition-colors"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-semibold text-slate-500 truncate">
                  {kpi.label}
                </span>
                <div className={`w-8 h-8 rounded-xl bg-gradient-to-tr ${kpi.color} flex items-center justify-center flex-shrink-0`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div>
                <div className="text-lg sm:text-2xl font-black text-slate-900 dark:text-slate-100 font-mono tracking-tight">
                  {kpi.val}
                </div>
                <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" />
                  <span>{kpi.change}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Middle Row: Funnel Chart & Industry Breakdown Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ================= Funnel Chart (7 cols) ================= */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                End-to-End Pipeline Conversion Funnel
              </h2>
              <p className="text-xs text-slate-500">
                Tracking lead volume from raw scrape to booked appointments
              </p>
            </div>
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
              4.2% End-to-End ROI
            </span>
          </div>

          {/* Interactive SVG Funnel Bar Representation */}
          <div className="space-y-2.5 pt-2">
            {metrics.funnel.map((step, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {step.stage}
                  </span>
                  <div className="flex items-center gap-2 font-mono">
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      {step.count.toLocaleString()}
                    </span>
                    <span className="text-[10px] text-slate-400">({step.percent})</span>
                  </div>
                </div>
                <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: step.percent,
                      backgroundColor: step.color
                    }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ================= Industry Breakdown Donut Chart (5 cols) ================= */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Industry Sector Breakdown
              </h2>
              <p className="text-xs text-slate-500">
                Active target verticals across Delhi NCR
              </p>
            </div>
          </div>

          {/* Custom SVG Donut Chart */}
          <div className="flex items-center justify-center py-2">
            <div className="relative w-44 h-44">
              <div className="w-full h-full rounded-full p-5" style={{ background: industryGradient }}>
                <div className="w-full h-full rounded-full bg-white dark:bg-slate-900"></div>
              </div>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-black text-slate-900 dark:text-slate-100 font-mono">
                  {metrics.ingested.toLocaleString()}
                </span>
                <span className="text-[10px] text-slate-500 font-medium">Total Leads</span>
              </div>
            </div>
          </div>

          {/* Donut Legend */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            {metrics.industry_breakdown.map((item, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }}></span>
                <span className="text-slate-600 dark:text-slate-400 truncate">{item.label}</span>
                <span className="font-bold text-slate-900 dark:text-slate-100 ml-auto font-mono">{item.percent}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Live Activity Feed & Daily Safety Meter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Live Activity Feed */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Activity className="w-4 h-4 text-brand-orange" />
              <span>Real-Time Execution Feed</span>
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
              Live Stream Active
            </span>
          </div>

          <div className="space-y-2">
            {activity.length > 0 ? (
              activity.map(act => (
                <div
                  key={act.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/60 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-emerald-500 font-bold">✓</span>
                    <span className="text-slate-700 dark:text-slate-300 truncate">
                      {act.text}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono whitespace-nowrap">
                    {act.time}
                  </span>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-xs text-slate-400 dark:text-slate-500 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No automated activity recorded yet. Live research and message dispatch events will stream here in real time.
              </div>
            )}
          </div>
        </div>

        {/* Safety Meter Card */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Daily Outreach Limit
            </h2>
          </div>

          <div className="space-y-3 text-center py-2">
            <div className="text-3xl font-black text-brand-orange font-mono">
              {activeSender?.sentToday || 0} / {activeSender?.dailyCap || 30}
            </div>
            <p className="text-xs text-slate-500">
              {Math.max(0, (activeSender?.dailyCap || 30) - (activeSender?.sentToday || 0))} sends remaining under the configured sender limit.
            </p>
            {/* Meter Bar */}
            <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-brand-orange rounded-full"
                style={{ width: `${Math.min(100, (((activeSender?.sentToday || 0) / (activeSender?.dailyCap || 30)) * 100))}%` }}
              ></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
