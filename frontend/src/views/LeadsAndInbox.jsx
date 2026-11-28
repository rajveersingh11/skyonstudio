import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { EmptyState } from '../components/common/EmptyState';
import {
  Users,
  Search,
  Filter,
  ArrowRight,
  ExternalLink,
  MessageSquare,
  CheckCircle2,
  Clock,
  Sparkles,
  Send,
  X,
  Phone,
  Tag,
  Trash2
} from 'lucide-react';
import { SectorBadge, StatusBadge } from '../components/common/Badge';

export function LeadsAndInbox() {
  const { leads, inboxThreads, setInboxThreads, addToast, user } = useApp();
  const [activeTab, setActiveTab] = useState('table'); // 'table' or 'inbox'
  const [sectorFilter, setSectorFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedThreadId, setSelectedThreadId] = useState(null);
  const [drawerLead, setDrawerLead] = useState(null);
  const [replyInput, setReplyInput] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);

  const refreshInbox = async () => {
    const result = await api.getInboxConversations();
    setInboxThreads(previous => {
      const previousById = new Map(previous.map(thread => [thread.id, thread]));
      return result.conversations.map(conversation => {
        const existing = previousById.get(conversation.id);
        const lastMessageTime = new Date(conversation.last_message_time);
        return {
          ...conversation,
          business_name: conversation.business_name || conversation.phone,
          last_message_time: Number.isNaN(lastMessageTime.getTime())
            ? ''
            : lastMessageTime.toLocaleString(),
          status_tag: conversation.unread_count > 0
            ? `${conversation.unread_count} unread`
            : 'WhatsApp',
          messages: existing?.messages?.length
            ? existing.messages
            : conversation.last_message
              ? [{ id: `preview-${conversation.id}`, text: conversation.last_message, sender: 'inbound' }]
              : [],
        };
      });
    });
    setSelectedThreadId(current => (
      result.conversations.some(conversation => conversation.id === current)
        ? current
        : (result.conversations[0]?.id || null)
    ));
  };

  const loadThreadMessages = async conversationId => {
    const result = await api.getConversationMessages(conversationId);
    setInboxThreads(previous => previous.map(thread => thread.id === conversationId
      ? {
          ...thread,
          ...result.conversation,
          business_name: result.conversation.business_name || result.conversation.phone,
          messages: result.messages,
          unread_count: 0,
          status_tag: 'WhatsApp',
        }
      : thread));
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (active) await refreshInbox();
      } catch (err) {
        if (active) addToast(`Could not load inbox: ${err.message}`, 'error');
      }
    };
    const handleInboxUpdate = () => load();
    load();
    window.addEventListener('skyon:inbox-update', handleInboxUpdate);
    return () => {
      active = false;
      window.removeEventListener('skyon:inbox-update', handleInboxUpdate);
    };
  }, []);

  // Filtered Leads
  const filteredLeads = leads.filter(l => {
    if (sectorFilter !== 'all' && l.sector !== sectorFilter) return false;
    if (search.trim()) {
      const query = search.toLowerCase();
      const match = (l.business_name || '').toLowerCase().includes(query) ||
                    (l.locality || '').toLowerCase().includes(query) ||
                    (l.phone || '').includes(query);
      if (!match) return false;
    }
    return true;
  });

  const activeThread = inboxThreads.find(t => t.id === selectedThreadId) || inboxThreads[0];

  useEffect(() => {
    if (activeTab !== 'inbox' || !activeThread?.id) return;
    loadThreadMessages(activeThread.id).catch(err => {
      addToast(`Could not load conversation: ${err.message}`, 'error');
    });
  }, [activeTab, activeThread?.id]);

  const handleSendReply = async () => {
    if (!replyInput.trim() || !activeThread?.id || isSendingReply) return;
    setIsSendingReply(true);
    try {
      await api.sendInboxReply(activeThread.id, replyInput.trim(), crypto.randomUUID());
      setReplyInput('');
      await loadThreadMessages(activeThread.id);
      await refreshInbox();
      addToast('Reply sent through WhatsApp Web.', 'success');
    } catch (err) {
      addToast(err.deliveryAmbiguous
        ? `Reply status is uncertain. Do not retry until confirmed: ${err.message}`
        : `Reply was not sent: ${err.message}`, err.deliveryAmbiguous ? 'warning' : 'error');
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleDeleteConversation = async () => {
    if (user?.role !== 'admin' || !activeThread?.id ||
        !window.confirm('Delete this conversation and all stored messages permanently?')) return;
    try {
      await api.deleteConversation(activeThread.id);
      setInboxThreads(previous => previous.filter(thread => thread.id !== activeThread.id));
      setSelectedThreadId(null);
      addToast('Conversation and messages deleted.', 'success');
    } catch (err) {
      addToast(`Could not delete conversation: ${err.message}`, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
            Leads Directory & Conversion Inbox
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Filter leads and handle persistent inbound WhatsApp messages from Meta.
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-slate-200/80 dark:bg-slate-800 rounded-xl self-start sm:self-auto">
          <button
            onClick={() => setActiveTab('table')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              activeTab === 'table'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Leads Table ({leads.length})
          </button>
          <button
            onClick={() => setActiveTab('inbox')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
              activeTab === 'inbox'
                ? 'bg-white dark:bg-slate-900 text-brand-orange shadow-sm font-bold'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Replies Inbox ({inboxThreads.length})</span>
          </button>
        </div>
      </div>

      {/* View 1: Filterable Master Table */}
      {activeTab === 'table' ? (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              <button
                onClick={() => setSectorFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  sectorFilter === 'all'
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
                }`}
              >
                All Sectors
              </button>
              <button
                onClick={() => setSectorFilter('clinic')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  sectorFilter === 'clinic'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 border border-slate-200 dark:border-slate-800'
                }`}
              >
                Clinics
              </button>
              <button
                onClick={() => setSectorFilter('realestate')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  sectorFilter === 'realestate'
                    ? 'bg-sky-600 text-white'
                    : 'bg-white dark:bg-slate-900 text-sky-600 dark:text-sky-400 border border-slate-200 dark:border-slate-800'
                }`}
              >
                Real Estate
              </button>
              <button
                onClick={() => setSectorFilter('jewellery')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  sectorFilter === 'jewellery'
                    ? 'bg-amber-600 text-white'
                    : 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 border border-slate-200 dark:border-slate-800'
                }`}
              >
                Jewellery
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search business or phone..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-orange/40"
              />
            </div>
          </div>

          {/* Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">Business Name</th>
                    <th className="py-3 px-4">Sector</th>
                    <th className="py-3 px-4">Phone Number</th>
                    <th className="py-3 px-4">Area & City</th>
                    <th className="py-3 px-4">Rating</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-center">Detail Timeline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {filteredLeads.map((lead, idx) => (
                    <tr
                      key={lead.id}
                      onClick={() => setDrawerLead(lead)}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 text-slate-400 font-mono">{idx + 1}</td>
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100">
                        {lead.business_name}
                      </td>
                      <td className="py-3 px-4">
                        <SectorBadge sector={lead.sector} size="xs" />
                      </td>
                      <td className="py-3 px-4 font-mono font-medium text-slate-600 dark:text-slate-400">
                        {lead.display_phone}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                        {lead.locality}, {lead.city}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-amber-500">{lead.rating}★</span>
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={lead.status} size="xs" />
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDrawerLead(lead);
                          }}
                          className="px-2.5 py-1 text-[11px] font-semibold text-brand-orange bg-brand-orange/10 hover:bg-brand-orange/20 rounded-lg transition-colors"
                        >
                          View Timeline →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : inboxThreads.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No WhatsApp Conversations Yet"
          description="When outreach campaigns are dispatched and leads reply to your connected WhatsApp number, two-way chats will appear here in real time."
        />
      ) : (
        /* View 2: Interactive Reply Inbox */
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 h-[620px] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-card overflow-hidden">
          {/* Inbox Threads List (Left 4 cols) */}
          <div className="md:col-span-4 border-r border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 font-bold text-xs">
              WhatsApp Conversations ({inboxThreads.length})
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {inboxThreads.map(thread => {
                const isSelected = thread.id === activeThread.id;
                return (
                  <button
                    key={thread.id}
                    onClick={() => setSelectedThreadId(thread.id)}
                    className={`w-full text-left p-3.5 transition-colors flex flex-col gap-1 ${
                      isSelected
                        ? 'bg-brand-orange/5 dark:bg-brand-orange/10 border-l-4 border-brand-orange'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {thread.business_name}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {thread.last_message_time}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {thread.messages[thread.messages.length - 1]?.text}
                    </div>
                    <div className="flex items-center gap-1.5 pt-1">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        {thread.status_tag}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Conversation View (Right 8 cols) */}
          <div className="md:col-span-8 flex flex-col overflow-hidden">
            {/* Contact Top Header */}
            <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {activeThread?.business_name}
                </span>
                <span className="text-[11px] text-slate-500 font-mono ml-2">
                  {activeThread?.phone}
                </span>
              </div>
              <SectorBadge sector={activeThread?.sector} size="xs" />
              {user?.role === 'admin' && (
                <button onClick={handleDeleteConversation} title="Delete stored conversation"
                  className="rounded-lg p-2 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto wa-chat-bg-light dark:wa-chat-bg-dark p-4 space-y-3">
              {activeThread?.messages.map(msg => (
                <div
                  key={msg.id}
                  className={`flex $                  {msg.sender === 'outbound' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[80%] p-3 text-xs leading-relaxed ${
                      msg.sender === 'outbound' ? 'wa-bubble-sent' : 'wa-bubble-received'
                    }`}
                  >
                    <p>{msg.text}</p>
                    <div className="flex justify-end text-[10px] text-slate-400 mt-1 font-mono">
                      {new Date(msg.timestamp).toLocaleString()}
                      {msg.status && msg.sender === 'outbound' ? ` · ${msg.status}` : ''}
                    </div>
                    {msg.errorMessage && (
                      <p className="mt-1 text-[10px] text-rose-600 dark:text-rose-400">
                        {msg.errorMessage}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Quick Reply Composer */}
            <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2">
              <input
                type="text"
                value={replyInput}
                onChange={e => setReplyInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSendReply()}
                placeholder="Reply to this customer (available within 24 hours of their last message)"
                className="flex-1 px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
              />
              <button
                onClick={handleSendReply}
                disabled={isSendingReply || !replyInput.trim()}
                className="px-4 py-2 bg-brand-orange hover:bg-brand-orange-hover text-white text-xs font-semibold rounded-xl shadow-sm transition-colors flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSendingReply ? 'Sending…' : 'Send'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-over Lead Detail Drawer */}
      {drawerLead && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col p-6 space-y-5 overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                  {drawerLead.business_name}
                </h3>
                <span className="text-xs text-slate-500 font-mono">
                  {drawerLead.display_phone}
                </span>
              </div>
              <button
                onClick={() => setDrawerLead(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Full 5-Step Timeline */}
            <div className="space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 block">
                Lead Journey Timeline
              </span>
              {(() => {
                const timeline = [
                  { step: 'Ingested', date: drawerLead.created_at || 'Database Record', details: `Imported with phone +${drawerLead.phone} in ${drawerLead.city || 'Delhi NCR'}.` },
                  ...(drawerLead.researched_at ? [{ step: 'Researched', date: drawerLead.researched_at, details: `Specialties analyzed: ${drawerLead.specialties_found || 'General specialties'}.` }] : []),
                  ...(drawerLead.custom_message ? [{ step: 'Pitch Drafted', date: drawerLead.updated_at || 'Ready', details: 'Tailored WhatsApp outreach message prepared with verified proof.' }] : []),
                  ...(drawerLead.sent_at ? [{ step: 'Dispatched', date: drawerLead.sent_at, details: `Message delivered via WhatsApp sender ${drawerLead.sender_id || 'Primary'}.` }] : []),
                ];
                return (
                  <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                    {timeline.map((t, i) => (
                      <div key={i} className="relative space-y-1 text-xs">
                        <span className="absolute -left-6 top-1 w-3 h-3 rounded-full bg-brand-orange border-2 border-white dark:border-slate-900"></span>
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {t.step}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">{t.date}</span>
                        </div>
                        <p className="text-slate-500 leading-relaxed">{t.details}</p>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
