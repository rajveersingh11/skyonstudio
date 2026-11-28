import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import {
  UploadCloud,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertTriangle,
  Copy,
  ArrowRight,
  Filter,
  Search,
  Sparkles,
  PhoneCall,
  ShieldCheck
} from 'lucide-react';
import { SectorBadge, SECTOR_CONFIG } from '../components/common/Badge';

export function Step1IngestClassify() {
  const { leads, setLeads, refreshLeadData, setCurrentView, addToast } = useApp();
  const [activeTab, setActiveTab] = useState('all');
  const [search, setSearch] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [latestUpload, setLatestUpload] = useState(null);

  // Handle Sector Change inline
  const handleSectorChange = async (leadId, newSector) => {
    try {
      await api.updateLeadSector(leadId, newSector);
      setLeads(prev => prev.map(l => l.id === leadId ? { ...l, sector: newSector } : l));
      addToast(`Updated sector classification to: ${SECTOR_CONFIG[newSector]?.label || newSector}`, 'success');
    } catch (err) {
      addToast(`Could not update sector: ${err.message}`, 'error');
    }
  };

  const handleFileUpload = async (file) => {
    if (!file) return;
    setIsUploading(true);
    try {
      const result = await api.uploadCsv(file);
      await refreshLeadData();
      setLatestUpload({
        total: result.rowsCount,
        imported: result.imported,
        duplicates: result.duplicates,
        invalid: result.invalid,
      });
      addToast(
        `Imported ${result.imported} rows; ${result.duplicates} duplicate and ${result.invalid} invalid rows.`,
        'success'
      );
    } catch (err) {
      addToast(`CSV upload failed: ${err.message}`, 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const totalRows = latestUpload?.total ?? leads.length;
  const validRows = latestUpload?.imported ?? leads.length;
  const removedDuplicates = latestUpload?.duplicates ?? 0;
  const invalidNumbers = latestUpload?.invalid ?? 0;

  // Sample CSV Download Template
  const handleDownloadTemplate = () => {
    const csvContent = "data:text/csv;charset=utf-8," + 
      "Business Name,Phone Number,Sector,Area / Locality,City,Rating,Reviews,Website\n" +
      "Dental Care Clinic,+91 98000 00001,clinic,South Extension,New Delhi,4.9,342,https://example-clinic.in\n" +
      "Prestige Jewellers,+91 98000 00002,jewellery,Karol Bagh,New Delhi,4.8,512,https://example-jewellery.com\n" +
      "Signature Realty Consultants,+91 98000 00003,realestate,Golf Course Road,Gurugram,4.7,188,https://example-realty.in\n" +
      "Luxe Salon & Spa,+91 98000 00004,salon_spa,Khan Market,New Delhi,4.8,276,https://example-salon.com\n" +
      "PowerFit Studio,+91 98000 00005,fitness,Sector 18,Noida,4.7,195,https://example-fitness.in";
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "SKYON_Sample_Indian_Leads_Template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addToast("Sample CSV template downloaded", "success");
  };

  // Filtered Leads
  const filteredLeads = leads.filter(l => {
    if (activeTab === 'opted_in' && !l.whatsapp_opt_in) return false;
    if (activeTab === 'needs_research' && l.custom_message) return false;
    if (activeTab === 'approved' && l.status !== 'Approved') return false;
    if (search.trim()) {
      const query = search.toLowerCase();
      const match = (l.business_name || '').toLowerCase().includes(query) ||
                    (l.locality || '').toLowerCase().includes(query) ||
                    (l.phone || '').includes(query);
      if (!match) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Screen Title & Lead Cleaner Intro */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-brand-orange px-2 py-0.5 rounded-full bg-brand-orange/10 uppercase tracking-wide">
              Pipeline Stage 1
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
              Ingest & Auto-Classify Leads
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Clean raw Google Maps & scraper exports, normalize Indian phone numbers (+91), eliminate duplicates, and classify business sectors.
          </p>
        </div>
        <button
          onClick={handleDownloadTemplate}
          className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-brand-indigo dark:text-indigo-400 bg-brand-indigo/10 hover:bg-brand-indigo/20 border border-brand-indigo/20 rounded-xl transition-colors shadow-sm self-start sm:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>Download Sample CSV Template</span>
        </button>
      </div>

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={e => {
          e.preventDefault();
          setIsDragging(false);
          void handleFileUpload(e.dataTransfer.files?.[0]);
        }}
        className={`relative border-2 border-dashed rounded-2xl p-8 sm:p-10 text-center transition-all duration-200 cursor-pointer ${
          isDragging
            ? 'border-brand-orange bg-brand-orange/5 dark:bg-brand-orange/10 scale-[1.005]'
            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/60 hover:border-brand-orange/60'
        }`}
      >
        <input
          type="file"
          accept=".csv"
          disabled={isUploading}
          onChange={e => {
            void handleFileUpload(e.target.files?.[0]);
            e.target.value = '';
          }}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        <div className="flex flex-col items-center justify-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-brand-indigo/10 to-brand-orange/20 text-brand-orange flex items-center justify-center shadow-sm">
            <UploadCloud className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
              Drag & Drop your Google Maps or Scraped CSV here
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              Supports Google Maps exported files, Justdial, IndiaMART, or custom CSVs. Automatically formats <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">+91 XXXXX XXXXX</span>.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1 text-xs font-medium text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
            <span>Accepts .csv up to 10MB</span>
          </div>
        </div>
      </div>

      {/* Cleaning Summary Bar */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-lg flex-shrink-0">
            ⚡
          </div>
          <div>
            <div className="text-xs text-slate-300 font-medium">Cleaning Pipeline Summary</div>
            <div className="text-sm sm:text-base font-extrabold tracking-tight">
              <span className="text-white">{totalRows.toLocaleString()} rows</span>
              <span className="text-slate-400 mx-2">→</span>
              <span className="text-emerald-400 font-black">{validRows.toLocaleString()} valid cleaned (+91)</span>
              <span className="text-slate-400 mx-2">→</span>
              <span className="text-rose-400 font-medium">138 removed (86 duplicates, 52 invalid)</span>
            </div>
          </div>
        </div>

        <button
          disabled={leads.length === 0}
          onClick={() => {
            if (leads.length === 0) return;
            setCurrentView('step2');
            addToast("Proceeding to Step 2: Live Web Research", "info");
          }}
          className="px-5 py-2.5 bg-gradient-to-r from-brand-orange to-brand-orange-hover text-white text-xs sm:text-sm font-bold rounded-xl shadow-glow-orange hover:shadow-lg transition-all flex items-center justify-center gap-2 self-stretch md:self-auto"
        >
          <span>{isUploading ? 'Uploading CSV…' : `Open Web Research (${leads.length.toLocaleString()})`}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setActiveTab('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === 'all'
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50'
            }`}
          >
            All Leads ({leads.length})
          </button>
          <button
            onClick={() => setActiveTab('opted_in')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === 'valid'
                ? 'bg-emerald-600 text-white'
                : 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50'
            }`}
          >
            Opted-In ({leads.filter(l => Boolean(l.whatsapp_opt_in)).length})
          </button>
          <button
            onClick={() => setActiveTab('needs_research')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === 'flagged'
                ? 'bg-rose-600 text-white'
                : 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50'
            }`}
          >
            Needs Research ({leads.filter(l => !l.custom_message).length})
          </button>
          <button
            onClick={() => setActiveTab('approved')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
              activeTab === 'duplicates'
                ? 'bg-amber-600 text-white'
                : 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50'
            }`}
          >
            Approved ({leads.filter(l => l.status === 'Approved').length})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Filter business or area..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-orange/40"
          />
        </div>
      </div>

      {/* Cleaned Data Table with Editable Industry Badges */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">#</th>
                <th className="py-3 px-4">Business Name</th>
                <th className="py-3 px-4">Phone Number</th>
                <th className="py-3 px-4">Industry Auto-Classification</th>
                <th className="py-3 px-4">Locality & City</th>
                <th className="py-3 px-4">Rating</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredLeads.map((lead, idx) => (
                <tr
                  key={lead.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3 px-4 text-slate-400 font-mono">{idx + 1}</td>
                  <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100">
                    {lead.business_name}
                  </td>
                  <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">
                    {lead.display_phone || lead.phone}
                  </td>
                  <td className="py-3 px-4">
                    {/* Editable Industry Dropdown */}
                    <div className="flex items-center gap-1.5">
                      <select
                        value={lead.sector}
                        onChange={e => handleSectorChange(lead.id, e.target.value)}
                        className="text-xs bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 font-medium focus:outline-none focus:ring-1 focus:ring-brand-orange"
                      >
                        <option value="clinic">🩺 Clinics & Health</option>
                        <option value="realestate">🏢 Real Estate</option>
                        <option value="jewellery">💎 Jewellery</option>
                        <option value="salon_spa">💇 Salon & Spa</option>
                        <option value="fitness">🏋️ Fitness & Gyms</option>
                        <option value="general">💼 General B2B</option>
                      </select>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                    {lead.locality}, {lead.city}
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {lead.rating}★
                    </span>
                    <span className="text-[10px] text-slate-400 ml-1">
                      ({lead.reviews_count})
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                      ✓ Cleaned
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
