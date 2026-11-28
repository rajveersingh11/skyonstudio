import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';

const AppContext = createContext();

const INDUSTRY_COLORS = {
  clinic: '#10b981',
  realestate: '#0ea5e9',
  jewellery: '#f59e0b',
  salon_spa: '#8b5cf6',
  fitness: '#f97316',
  general: '#64748b',
};

const INDUSTRY_LABELS = {
  clinic: 'Clinics',
  realestate: 'Real Estate',
  jewellery: 'Jewellery',
  salon_spa: 'Salon & Spa',
  fitness: 'Fitness',
  general: 'General B2B',
};

function mapServerMetrics(stats) {
  const total = stats.total || 0;
  const stages = [
    ['Ingested', total, '#4338ca'],
    ['Researched', stats.researched || 0, '#0ea5e9'],
    ['Drafted', stats.drafted || 0, '#f59e0b'],
    ['Approved', stats.approved || 0, '#ff8a3d'],
    ['Sent', stats.sent || 0, '#10b981'],
    ['Replied', stats.replied || 0, '#8b5cf6'],
  ];

  return {
    ingested: total,
    researched: stats.researched || 0,
    messages_drafted: stats.drafted || 0,
    approved_for_sending: stats.approved || 0,
    sent_today: stats.sent_today || 0,
    replies_count: stats.replied || 0,
    appointments_booked: stats.booked || 0,
    funnel: stages.map(([stage, count, color]) => ({
      stage,
      count,
      color,
      percent: `${total ? Math.round((count / total) * 100) : 0}%`,
    })),
    industry_breakdown: (stats.industry_breakdown || []).map(item => ({
      sector: item.sector,
      label: INDUSTRY_LABELS[item.sector] || item.sector,
      count: item.count,
      percent: `${total ? Math.round((item.count / total) * 100) : 0}`,
      color: INDUSTRY_COLORS[item.sector] || INDUSTRY_COLORS.general,
    })),
  };
}

export function AppProvider({ children, user, onLogout }) {
  // Navigation & Screen View State: 'dashboard', 'step1', 'step2', 'step3', 'step4', 'leads', 'inbox', 'rag', 'settings'
  const [currentView, setCurrentView] = useState('dashboard');
  
  // Theme State (Default: light, persisted in localStorage)
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('skyon_theme') || 'light';
  });

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('skyon_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  };

  // Sidebar Collapse State
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Core Data States
  const [leads, setLeads] = useState([]);
  const [caseStudies, setCaseStudies] = useState([]);
  const [senders, setSenders] = useState([]);
  const [activeSenderId, setActiveSenderId] = useState(null);
  const [inboxThreads, setInboxThreads] = useState([]);
  const [metrics, setMetrics] = useState(() => mapServerMetrics({}));
  const [activity, setActivity] = useState([]);

  // Active Lead for Message Studio & Lead Detail Drawer
  const [selectedLeadId, setSelectedLeadId] = useState(null);
  const [drawerLeadId, setDrawerLeadId] = useState(null);

  // Search Command Palette (Ctrl+K)
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Modals
  const [testSendModalOpen, setTestSendModalOpen] = useState(false);
  const [swapCaseStudyModalOpen, setSwapCaseStudyModalOpen] = useState(false);

  // Execution Running States
  const [isResearching, setIsResearching] = useState(false);
  const [isCampaignRunning, setIsCampaignRunning] = useState(false);
  const [campaignProgress, setCampaignProgress] = useState({ current: 0, total: 0, countdown: 0 });

  // Safety & Campaign Settings
  const [campaignSettings, setCampaignSettings] = useState({
    minDelay: 45,
    maxDelay: 90,
    dailyCap: 30,
    startHour: 10,
    endHour: 19,
    autoRotate: true,
  });

  // Toast Notifications
  const [toasts, setToasts] = useState([]);
  const addToast = (message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };
  const removeToast = (id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const refreshLeadData = async () => {
    const [statsData, leadsData] = await Promise.all([
      api.getStats(),
      api.getLeads({ limit: 1000 }),
    ]);

    if (!statsData?.success || !leadsData?.success || !Array.isArray(leadsData.rows)) {
      throw new Error('Unable to refresh leads from the server.');
    }

    setMetrics(prev => ({ ...prev, ...mapServerMetrics(statsData.stats || {}) }));
    setLeads(leadsData.rows);
    setSelectedLeadId(current => leadsData.rows.some(lead => lead.id === current)
      ? current
      : (leadsData.rows[0]?.id || null));
  };

  // Keyboard shortcut listener for Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Initial Live Backend Hydration (Leads, Metrics, Senders from SQLite & WhatsApp Service)
  useEffect(() => {
    let isMounted = true;
    async function hydrateInitialData() {
      try {
        // 1. Hydrate Stats & Metrics
        const statsData = await api.getStats();
        if (isMounted && statsData && statsData.success && statsData.stats) {
          setMetrics(prev => ({
            ...prev,
            ...mapServerMetrics(statsData.stats),
          }));
        }

        // 2. Hydrate Leads from SQLite Database
        const leadsData = await api.getLeads({ limit: 1000 });
        if (isMounted && leadsData && leadsData.success && Array.isArray(leadsData.rows)) {
          setLeads(leadsData.rows);
          setSelectedLeadId(leadsData.rows[0]?.id || null);
        }

        // 3. Hydrate WhatsApp Senders & Live Sessions
        const sendersData = await api.getSenders();
        if (isMounted && sendersData && sendersData.success && Array.isArray(sendersData.senders) && sendersData.senders.length > 0) {
          setSenders(sendersData.senders.map(s => ({
            id: s.senderId,
            senderId: s.senderId,
            status: s.status,
            phoneNumber: s.number ? `+${String(s.number).replace(/\D/g, '')}` : 'WhatsApp Web not connected',
            provider: s.provider,
            health: s.status === 'ready' ? 'Connected' : 'Not connected',
            sentToday: s.sentToday || 0,
            dailyCap: s.dailyCap || 30,
          })));
          const activeS = sendersData.senders.find(s => ['ready', 'awaiting_scan', 'connecting'].includes(s.status)) || sendersData.senders[0];
          if (activeS) {
            setActiveSenderId(activeS.senderId);
          }
        }

        // 4. Hydrate Case Studies & Knowledge Base from SQLite FTS5 RAG
        const knowledgeData = await api.getKnowledge();
        if (isMounted && knowledgeData && knowledgeData.success && Array.isArray(knowledgeData.items)) {
          setCaseStudies(knowledgeData.items.map(k => ({
            id: k.id,
            sector: k.sector,
            title: k.title,
            locality: 'Delhi NCR',
            metric_badge: k.metrics,
            metrics: k.metrics,
            tags: (k.tags || '').split(',').map(t => t.trim()),
            summary: k.summary,
            leads_count: 0
          })));
        }
      } catch (err) {
        console.warn('Initial live backend hydration fallback to default data:', err.message);
      }
    }

    hydrateInitialData();
    return () => { isMounted = false; };
  }, []);

  // Sync with live backend SSE stream
  useEffect(() => {
    let sse = null;
    try {
      sse = new EventSource('/api/events', { withCredentials: true });
      sse.addEventListener('open', () => {
        console.log('[SSE] Connected to real-time event stream');
      });
      sse.addEventListener('log', (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data && (data.text || data.message)) {
            setActivity(prev => [{
              id: `${Date.now()}-${Math.random()}`,
              text: data.text || data.message,
              time: data.timestamp || new Date().toLocaleTimeString(),
              type: data.type || 'info',
            }, ...prev].slice(0, 8));
          }
        } catch (err) {}
      });
      sse.addEventListener('research:progress', (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data) {
            setIsResearching(true);
            if (data.leadId) {
              setLeads(prev => prev.map(l => l.id === data.leadId
                ? { ...l, research_status: data.status }
                : l));
            }
          }
        } catch (err) {}
      });
      sse.addEventListener('research:item_complete', (e) => {
        try {
          const data = JSON.parse(e.data);
          setLeads(prev => prev.map(lead => {
            if (lead.id !== data.leadId) return lead;
            if (data.status === 'failed') return { ...lead, research_status: 'failed' };
            return {
              ...lead,
              custom_message: data.customMessage,
              brand_persona: data.brandPersona,
              research_notes: data.researchNotes,
              sector: data.sector || lead.sector,
              research_status: 'completed',
            };
          }));
        } catch (err) {}
      });
      sse.addEventListener('research:completed', () => {
        setIsResearching(false);
        addToast('Live Web Research Completed!', 'success');
        refreshLeadData().catch(err => addToast(`Could not refresh research results: ${err.message}`, 'error'));
      });
      sse.addEventListener('sender:update', event => {
        try {
          const data = JSON.parse(event.data);
          const senderId = data.phoneNumber || 'whatsapp-web';
          const status = data.connected
            ? 'ready'
            : ['qr', 'pairing_code', 'authenticated'].includes(data.state)
              ? 'awaiting_scan'
              : data.state === 'connecting'
                ? 'connecting'
                : 'disconnected';
          setSenders(previous => {
            const current = previous[0] || {};
            return [{
              ...current,
              id: senderId,
              senderId,
              status,
              provider: 'whatsapp_web',
              phoneNumber: data.phoneNumber ? `+${data.phoneNumber}` : 'WhatsApp Web not connected',
              health: data.connected ? 'Connected' : 'Not connected',
            }];
          });
          setActiveSenderId(senderId);
        } catch (err) {
          console.warn('Could not process WhatsApp session status:', err.message);
        }
      });
      sse.addEventListener('campaign:progress', (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data) {
            setIsCampaignRunning(true);
            setCampaignProgress({
              current: data.sentCount || 0,
              total: data.total || 0,
              countdown: data.delaySeconds || 45,
            });
            if (data.stats) {
              setMetrics(prev => ({ ...prev, ...mapServerMetrics(data.stats) }));
            }
            if (data.senderId) {
              setSenders(prev => prev.map(sender => (
                sender.id === data.senderId || sender.senderId === data.senderId
                  ? { ...sender, sentToday: data.senderSentToday || 0 }
                  : sender
              )));
            }
          }
        } catch (err) {}
      });
      sse.addEventListener('campaign:completed', (e) => {
        setIsCampaignRunning(false);
        addToast('WhatsApp Outreach Campaign Completed!', 'success');
        try {
          const data = JSON.parse(e.data);
          if (data.stats) setMetrics(prev => ({ ...prev, ...mapServerMetrics(data.stats) }));
          if (data.senderId) {
            setSenders(prev => prev.map(sender => (
              sender.id === data.senderId || sender.senderId === data.senderId
                ? { ...sender, sentToday: data.senderSentToday || 0 }
                : sender
            )));
          }
        } catch (err) {}
      });
      sse.addEventListener('inbox:update', () => {
        window.dispatchEvent(new Event('skyon:inbox-update'));
      });
      sse.onerror = () => {
        // Browser automatically attempts reconnect
      };
    } catch (e) {
      console.log('SSE offline or simulation:', e.message);
    }
    return () => {
      if (sse) sse.close();
    };
  }, []);

  // Update lead message
  const updateLeadCustomMessage = async (leadId, newMessage) => {
    await api.updateLeadMessage(leadId, newMessage);
    setLeads(prev => prev.map(l => l.id === leadId ? { ...l, custom_message: newMessage, status: 'Drafted' } : l));
    addToast('Message updated and saved', 'success');
  };

  const setLeadConsent = async (leadId, optedIn, source = 'manual_attestation') => {
    await api.setLeadConsent(leadId, optedIn, source);
    setLeads(prev => prev.map(lead => lead.id === leadId ? {
      ...lead,
      whatsapp_opt_in: optedIn ? 1 : 0,
      status: !optedIn && lead.status === 'Approved' ? 'Pending' : lead.status,
    } : lead));
  };

  const approveLead = async (leadId) => {
    await api.approveLead(leadId);
    setLeads(prev => prev.map(l => l.id === leadId ? { ...l, status: 'Approved' } : l));
    addToast('Lead approved for campaign sending (Ready to dispatch)', 'success');
  };

  // Swap case study for lead
  const swapLeadCaseStudy = (leadId, caseStudyId) => {
    const study = caseStudies.find(c => c.id === caseStudyId);
    if (!study) return;
    setLeads(prev => prev.map(l => {
      if (l.id === leadId) {
        return {
          ...l,
          matched_case_study: {
            id: study.id,
            title: study.title,
            metric: study.metric_badge,
            summary: study.summary
          }
        };
      }
      return l;
    }));
    setSwapCaseStudyModalOpen(false);
    addToast(`Swapped case study to: "${study.title}"`, 'info');
  };

  const activeLead = leads.find(l => l.id === selectedLeadId) || leads[0];
  const activeSender = senders.find(s => s.id === activeSenderId || s.senderId === activeSenderId) || senders[0];

  return (
    <AppContext.Provider
      value={{
        currentView,
        setCurrentView,
          user,
          onLogout,
        theme,
        toggleTheme,
        isSidebarCollapsed,
        setIsSidebarCollapsed,
        leads,
        setLeads,
        refreshLeadData,
        selectedLeadId,
        setSelectedLeadId,
        activeLead,
        updateLeadCustomMessage,
        approveLead,
        setLeadConsent,
        swapLeadCaseStudy,
        drawerLeadId,
        setDrawerLeadId,
        caseStudies,
        setCaseStudies,
        senders,
        setSenders,
        activeSender,
        activeSenderId,
        setActiveSenderId,
        inboxThreads,
        setInboxThreads,
        metrics,
        setMetrics,
        activity,
        isResearching,
        setIsResearching,
        isCampaignRunning,
        setIsCampaignRunning,
        campaignProgress,
        setCampaignProgress,
        campaignSettings,
        setCampaignSettings,
        toasts,
        addToast,
        removeToast,
        isSearchOpen,
        setIsSearchOpen,
        testSendModalOpen,
        setTestSendModalOpen,
        swapCaseStudyModalOpen,
        setSwapCaseStudyModalOpen
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
}
