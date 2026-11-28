import React, { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { LoginScreen } from './components/auth/LoginScreen';
import { api } from './services/api';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { PipelineStepper } from './components/layout/PipelineStepper';
import { MobileNav } from './components/layout/MobileNav';

// Views
import { DashboardOverview } from './views/DashboardOverview';
import { Step1IngestClassify } from './views/Step1IngestClassify';
import { Step2LiveResearch } from './views/Step2LiveResearch';
import { Step3MessageStudio } from './views/Step3MessageStudio';
import { Step4CampaignSending } from './views/Step4CampaignSending';
import { LeadsAndInbox } from './views/LeadsAndInbox';
import { KnowledgeBaseRAG } from './views/KnowledgeBaseRAG';
import { SettingsStudio } from './views/SettingsStudio';

// Modals & Feedback
import { SearchModal } from './components/modals/SearchModal';
import { TestSendModal } from './components/modals/TestSendModal';
import { SwapCaseStudyModal } from './components/modals/SwapCaseStudyModal';
import { ToastContainer } from './components/common/Toast';

function MainContent() {
  const { currentView, isSidebarCollapsed } = useApp();

  const isPipelineStep = ['step1', 'step2', 'step3', 'step4'].includes(currentView);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 transition-colors">
      <Sidebar />
      <TopBar />

      <main
        className={`flex-1 transition-all duration-300 pt-20 pb-20 md:pb-10 px-4 sm:px-6 lg:px-8 ${
          isSidebarCollapsed ? 'ml-20' : 'ml-0 md:ml-64'
        }`}
      >
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Persistent Horizontal Pipeline Stepper on all pipeline views */}
          {isPipelineStep && <PipelineStepper />}

          {/* View Router */}
          {currentView === 'dashboard' && <DashboardOverview />}
          {currentView === 'step1' && <Step1IngestClassify />}
          {currentView === 'step2' && <Step2LiveResearch />}
          {currentView === 'step3' && <Step3MessageStudio />}
          {currentView === 'step4' && <Step4CampaignSending />}
          {currentView === 'leads' && <LeadsAndInbox />}
          {currentView === 'rag' && <KnowledgeBaseRAG />}
          {currentView === 'settings' && <SettingsStudio />}
        </div>
      </main>

      {/* Modals & Overlays */}
      <SearchModal />
      <TestSendModal />
      <SwapCaseStudyModal />
      <ToastContainer />
      <MobileNav />
    </div>
  );
}

export default function App() {
  const [auth, setAuth] = useState({ loading: true, user: null, error: null });

  useEffect(() => {
    let active = true;
    api.getCurrentUser().then(data => {
      if (!active) return;
      api.setCsrfToken(data.csrfToken);
      setAuth({ loading: false, user: data.user, error: null });
    }).catch(err => {
      if (!active) return;
      api.setCsrfToken(null);
      const needsLogin = err.message === 'Authentication required.' || err.message === 'unauthenticated';
      setAuth({ loading: false, user: null, error: needsLogin ? null : err.message });
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const expireSession = () => {
      api.setCsrfToken(null);
      setAuth({ loading: false, user: null, error: 'Your session expired. Please sign in again.' });
    };
    window.addEventListener('skyon:session-expired', expireSession);
    return () => window.removeEventListener('skyon:session-expired', expireSession);
  }, []);

  const handleLogin = async (email, password) => {
    const data = await api.login(email, password);
    if (data.csrfToken) api.setCsrfToken(data.csrfToken);
    setAuth({ loading: false, user: data.user, error: null });
  };

  const handleRegister = async (email, password) => {
    const data = await api.register(email, password);
    if (data.csrfToken) api.setCsrfToken(data.csrfToken);
    setAuth({ loading: false, user: data.user, error: null });
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      api.setCsrfToken(null);
      setAuth({ loading: false, user: null, error: null });
    }
  };

  if (auth.loading) {
    return <div className="min-h-screen bg-slate-950" aria-label="Checking sign-in" />;
  }
  if (!auth.user) {
    return <LoginScreen onLogin={handleLogin} onRegister={handleRegister} error={auth.error} />;
  }
  return (
    <AppProvider user={auth.user} onLogout={handleLogout}>
      <MainContent />
    </AppProvider>
  );
}
