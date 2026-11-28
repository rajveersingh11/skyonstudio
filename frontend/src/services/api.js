/**
 * Unified API Client for SKYON WhatsApp Studio
 * Connects to live Express endpoints with graceful local fallback
 */

const API_BASE = '/api';
let csrfToken = null;

async function requestJson(path, options) {
  const url = path.startsWith(`${API_BASE}/`) ? path : `${API_BASE}${path}`;
  const requestOptions = { ...options, credentials: 'same-origin' };
  const headers = new Headers(options?.headers || {});
  if (csrfToken && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(String(options?.method || 'GET').toUpperCase())) {
    headers.set('X-CSRF-Token', csrfToken);
  }
  requestOptions.headers = headers;
  const res = await fetch(url, requestOptions);
  if (res.status === 401 && !url.endsWith('/auth/login') && !url.endsWith('/auth/me')) {
    window.dispatchEvent(new Event('skyon:session-expired'));
  }
  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error(`Server returned an invalid response (${res.status}).`);
  }
  if (!res.ok || data?.success === false) {
    const error = new Error(data?.message || data?.error || `Request failed (${res.status}).`);
    error.deliveryAmbiguous = Boolean(data?.deliveryAmbiguous);
    throw error;
  }
  return data;
}

export const api = {
  setCsrfToken(token) {
    csrfToken = token || null;
  },

  async getCurrentUser() {
    return requestJson('/auth/me');
  },

  async register(email, password, code) {
    return requestJson('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, ...(code ? { code } : {}) }),
    });
  },

  async login(email, password) {
    return requestJson('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
  },

  async logout() {
    return requestJson('/auth/logout', { method: 'POST' });
  },

  async changePassword(currentPassword, newPassword) {
    return requestJson('/auth/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  async getUsers() {
    return requestJson('/auth/users');
  },

  async getSettingsStatus() {
    return requestJson('/settings/status');
  },

  async getWhatsAppSession() {
    return requestJson('/senders/session');
  },

  async startWhatsAppSession(mode, phoneNumber = '') {
    return requestJson('/senders/session/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, phoneNumber }),
    });
  },

  async stopWhatsAppSession() {
    return requestJson('/senders/session/stop', { method: 'POST' });
  },

  async createUser(user) {
    return requestJson('/auth/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user),
    });
  },

  async setUserActive(userId, active) {
    return requestJson(`/auth/users/${encodeURIComponent(userId)}/active`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active }),
    });
  },

  // Leads & Stats
  async getLeads(params = {}) {
    try {
      const query = new URLSearchParams(params).toString();
      const res = await fetch(`${API_BASE}/leads?${query}`);
      if (!res.ok) throw new Error('API request failed');
      return await res.json();
    } catch (e) {
      console.warn('API getLeads fallback to local data:', e.message);
      return null;
    }
  },

  async getStats() {
    try {
      const res = await fetch(`${API_BASE}/stats`);
      if (!res.ok) throw new Error('API request failed');
      return await res.json();
    } catch (e) {
      console.warn('API getStats fallback:', e.message);
      return null;
    }
  },

  async listCsvFiles() {
    try {
      const res = await fetch(`${API_BASE}/csvs`);
      if (!res.ok) throw new Error('API request failed');
      return await res.json();
    } catch (e) {
      return { success: true, csvs: [] };
    }
  },

  async uploadCsv(file) {
    const formData = new FormData();
    formData.append('csvFile', file);
    return requestJson('/csv/upload', {
      method: 'POST',
      body: formData,
    });
  },

  async updateLeadMessage(leadId, customMessage) {
    return requestJson('/csv/update-row', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leadId, customMessage }),
    });
  },

  async updateLeadSector(leadId, sector) {
    return requestJson(`/leads/${encodeURIComponent(leadId)}/sector`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sector }),
    });
  },

  async setLeadConsent(leadId, optedIn, source = 'manual_attestation') {
    return requestJson(`/leads/${encodeURIComponent(leadId)}/consent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ optedIn, source }),
    });
  },

  async approveLead(leadId) {
    return requestJson(`/leads/${encodeURIComponent(leadId)}/approve`, {
      method: 'POST',
    });
  },

  // Senders & WhatsApp Sessions
  async getSenders() {
    try {
      const res = await fetch(`${API_BASE}/senders`);
      if (!res.ok) throw new Error('API request failed');
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  async sendTestMessage(senderId, testNumber, customMessage) {
    return requestJson('/senders/test-send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senderId, testNumber, customMessage }),
    });
  },

  async getInboxConversations() {
    return requestJson('/inbox/conversations');
  },

  async getConversationMessages(conversationId) {
    return requestJson(`/inbox/conversations/${encodeURIComponent(conversationId)}/messages`);
  },

  async sendInboxReply(conversationId, body, clientMessageId) {
    return requestJson(`/inbox/conversations/${encodeURIComponent(conversationId)}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body, clientMessageId }),
    });
  },

  async deleteConversation(conversationId) {
    return requestJson(`/inbox/conversations/${encodeURIComponent(conversationId)}`, {
      method: 'DELETE',
    });
  },

  // Research Actions
  async startResearch(options = {}) {
    return requestJson('/research/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options),
    });
  },

  async stopResearch() {
    return requestJson('/research/stop', { method: 'POST' });
  },

  // Campaign Actions
  async startCampaign(options = {}) {
    return requestJson('/campaign/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options),
    });
  },

  async stopCampaign() {
    return requestJson('/campaign/stop', { method: 'POST' });
  },

  // RAG Knowledge Base
  async getKnowledge(sector = null) {
    try {
      const url = sector ? `${API_BASE}/knowledge?sector=${sector}` : `${API_BASE}/knowledge`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('API request failed');
      return await res.json();
    } catch (e) {
      return null;
    }
  },

  async addKnowledge(data) {
    return requestJson('/knowledge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },
};
