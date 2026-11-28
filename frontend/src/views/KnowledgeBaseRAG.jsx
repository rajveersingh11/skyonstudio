import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { BookOpen, Plus, Tag, Search, Check, Sparkles, X } from 'lucide-react';
import { SectorBadge } from '../components/common/Badge';

export function KnowledgeBaseRAG() {
  const { caseStudies, setCaseStudies, addToast } = useApp();
  const [sectorFilter, setSectorFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Form State
  const [form, setForm] = useState({
    title: '',
    sector: 'clinic',
    locality: '',
    metric_badge: '',
    metrics: '',
    tags: '',
    summary: ''
  });

  const filteredStudies = caseStudies.filter(cs => {
    if (sectorFilter !== 'all' && cs.sector !== sectorFilter) return false;
    if (search.trim()) {
      const match = cs.title.toLowerCase().includes(search.toLowerCase()) ||
                    cs.tags.some(t => t.toLowerCase().includes(search.toLowerCase())) ||
                    cs.summary.toLowerCase().includes(search.toLowerCase());
      if (!match) return false;
    }
    return true;
  });

  const handleAddCaseStudy = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.summary.trim() || !form.metric_badge.trim()) {
      addToast('Title, metric, and summary are required', 'warning');
      return;
    }
    setIsSaving(true);
    try {
      const tags = form.tags.split(',').map(t => t.trim()).filter(Boolean);
      const result = await api.addKnowledge({
        title: form.title.trim(),
        sector: form.sector,
        category: 'case_study',
        tags: tags.join(', '),
        summary: form.summary.trim(),
        metrics: form.metric_badge.trim(),
        content: `${form.summary.trim()}\n\n${form.metric_badge.trim()}\n\n${tags.join(', ')}`,
      });
      setCaseStudies(prev => [{
        id: result.id,
        sector: form.sector,
        title: form.title.trim(),
        locality: form.locality || 'Delhi NCR',
        metric_badge: form.metric_badge.trim(),
        metrics: form.metric_badge.trim(),
        tags,
        summary: form.summary.trim(),
        leads_count: 0,
      }, ...prev]);
      setModalOpen(false);
      setForm({ title: '', sector: 'clinic', locality: '', metric_badge: '', metrics: '', tags: '', summary: '' });
      addToast(`Saved case study "${form.title}" to the knowledge base.`, 'success');
    } catch (err) {
      addToast(`Could not save case study: ${err.message}`, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
            RAG Knowledge Base & Peer Social Proof
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Indexed in SQLite FTS5. Gemini dynamically retrieves these verified peer metrics and injects them into personalized cold pitches.
          </p>
        </div>

        <button
          onClick={() => setModalOpen(true)}
          className="px-4 py-2 bg-brand-orange hover:bg-brand-orange-hover text-white text-xs sm:text-sm font-semibold rounded-xl shadow-card transition-all flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Case Study</span>
        </button>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {['all', 'clinic', 'realestate', 'jewellery', 'salon_spa', 'fitness', 'general'].map(s => (
            <button
              key={s}
              onClick={() => setSectorFilter(s)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                sectorFilter === s
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
              }`}
            >
              {s === 'all' ? 'All Case Studies' : s.replace('_', ' ').toUpperCase()}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search tags or client name..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-orange/40"
          />
        </div>
      </div>

      {/* Case Studies Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredStudies.map(cs => (
          <div
            key={cs.id}
            className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-card flex flex-col justify-between space-y-4 hover:border-brand-orange/40 transition-colors"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <SectorBadge sector={cs.sector} size="xs" />
                <span className="text-[10px] font-mono font-semibold text-slate-400">
                  {cs.leads_count} leads using this
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                {cs.title}
              </h3>
              {/* Highlight Metric Pill */}
              <div className="p-2.5 rounded-xl bg-brand-orange/10 border border-brand-orange/20 text-brand-orange font-bold text-xs">
                {cs.metric_badge}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {cs.summary}
              </p>
            </div>

            {/* Tags */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5">
              {cs.tags.map((tag, i) => (
                <span
                  key={i}
                  className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Add Case Study Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                Add New RAG Case Study
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCaseStudy} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Client / Practice Name:</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={e => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Apex Dental GK-1"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Target Sector:</label>
                  <select
                    value={form.sector}
                    onChange={e => setForm({ ...form, sector: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <option value="clinic">Clinic</option>
                    <option value="realestate">Real Estate</option>
                    <option value="jewellery">Jewellery</option>
                    <option value="salon_spa">Salon & Spa</option>
                    <option value="fitness">Fitness</option>
                    <option value="general">B2B</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Metric Badge:</label>
                  <input
                    type="text"
                    required
                    value={form.metric_badge}
                    onChange={e => setForm({ ...form, metric_badge: e.target.value })}
                    placeholder="e.g. +38 Bookings / 30 Days"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Tags (comma-separated):</label>
                <input
                  type="text"
                  value={form.tags}
                  onChange={e => setForm({ ...form, tags: e.target.value })}
                  placeholder="invisalign, aligners, gk-1"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Summary / Story:</label>
                <textarea
                  rows={3}
                  required
                  value={form.summary}
                  onChange={e => setForm({ ...form, summary: e.target.value })}
                  placeholder="Describe problem solved and automation delivered..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full py-2.5 bg-brand-orange hover:bg-brand-orange-hover text-white font-semibold rounded-xl shadow-card transition-all"
              >
                {isSaving ? 'Saving…' : 'Save to Knowledge Base'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
