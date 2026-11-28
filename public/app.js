/**
 * SKYON WhatsApp Outreach & AI Research Studio - Frontend Controller
 */

// Application State
const state = {
  csvs: [],
  activeCsv: null,
  rows: [],
  filteredRows: [],
  stats: null,
  senders: [],
  activeSenderId: 'default',
  activeFilter: 'all',
  activeSector: 'all',
  searchQuery: '',
  activeRowIndex: null,
  researchRunning: false,
  campaignRunning: false,
  progressCurrent: 0,
  progressTotal: 0,
};

// DOM Elements
const el = {
  csvSelect: document.getElementById('csvSelect'),
  btnRefreshCsvs: document.getElementById('btnRefreshCsvs'),
  dropzone: document.getElementById('dropzone'),
  fileInput: document.getElementById('fileInput'),

  statTotal: document.getElementById('statTotal'),
  statResearched: document.getElementById('statResearched'),
  statPending: document.getElementById('statPending'),
  statSent: document.getElementById('statSent'),
  statDuplicates: document.getElementById('statDuplicates'),

  dbStatusText: document.getElementById('dbStatusText'),
  btnExportMenu: document.getElementById('btnExportMenu'),
  exportMenu: document.getElementById('exportMenu'),

  senderSelect: document.getElementById('senderSelect'),
  btnRefreshSenders: document.getElementById('btnRefreshSenders'),
  currentSenderDot: document.getElementById('currentSenderDot'),
  currentSenderLabel: document.getElementById('currentSenderLabel'),
  senderStatusPill: document.getElementById('senderStatusPill'),
  senderStatusDot: document.getElementById('senderStatusDot'),
  senderStatusText: document.getElementById('senderStatusText'),
  btnOpenPairingModal: document.getElementById('btnOpenPairingModal'),
  btnOpenQrModal: document.getElementById('btnOpenQrModal'),
  btnDisconnectSender: document.getElementById('btnDisconnectSender'),

  researchEngine: document.getElementById('researchEngine'),
  researchLimit: document.getElementById('researchLimit'),
  chkShowChrome: document.getElementById('chkShowChrome'),
  chkForceResearch: document.getElementById('chkForceResearch'),
  btnStartResearch: document.getElementById('btnStartResearch'),
  btnStopResearch: document.getElementById('btnStopResearch'),
  researchBtnIcon: document.getElementById('researchBtnIcon'),
  researchBtnText: document.getElementById('researchBtnText'),

  sendLimit: document.getElementById('sendLimit'),
  minDelayInput: document.getElementById('minDelayInput'),
  maxDelayInput: document.getElementById('maxDelayInput'),
  btnStartCampaign: document.getElementById('btnStartCampaign'),
  btnStopCampaign: document.getElementById('btnStopCampaign'),
  campaignBtnIcon: document.getElementById('campaignBtnIcon'),
  campaignBtnText: document.getElementById('campaignBtnText'),
  btnOpenTestModal: document.getElementById('btnOpenTestModal'),

  progressBarContainer: document.getElementById('progressBarContainer'),
  progressLabel: document.getElementById('progressLabel'),
  progressCount: document.getElementById('progressCount'),
  progressBar: document.getElementById('progressBar'),

  sectorTabs: document.getElementById('sectorTabs'),
  filterTabs: document.getElementById('filterTabs'),
  searchInput: document.getElementById('searchInput'),
  leadsTableBody: document.getElementById('leadsTableBody'),
  tableCountText: document.getElementById('tableCountText'),
  consoleBox: document.getElementById('consoleBox'),
  btnClearLogs: document.getElementById('btnClearLogs'),

  // Modals
  messageModal: document.getElementById('messageModal'),
  btnCloseMessageModal: document.getElementById('btnCloseMessageModal'),
  modalBizName: document.getElementById('modalBizName'),
  modalBizPhone: document.getElementById('modalBizPhone'),
  waPreviewRecipient: document.getElementById('waPreviewRecipient'),
  waMessageTextRender: document.getElementById('waMessageTextRender'),
  modalPersonaBadge: document.getElementById('modalPersonaBadge'),
  modalSpecialtiesText: document.getElementById('modalSpecialtiesText'),
  modalNotesText: document.getElementById('modalNotesText'),
  customMessageEditor: document.getElementById('customMessageEditor'),
  btnSaveEditedMessage: document.getElementById('btnSaveEditedMessage'),
  btnSendSingleTest: document.getElementById('btnSendSingleTest'),

  pairingModal: document.getElementById('pairingModal'),
  btnClosePairingModal: document.getElementById('btnClosePairingModal'),
  pairingPhoneInput: document.getElementById('pairingPhoneInput'),
  btnRequestPairingCode: document.getElementById('btnRequestPairingCode'),
  pairingCodeDisplay: document.getElementById('pairingCodeDisplay'),
  pairingCodeDigits: document.getElementById('pairingCodeDigits'),

  qrModal: document.getElementById('qrModal'),
  btnCloseQrModal: document.getElementById('btnCloseQrModal'),
  qrContainer: document.getElementById('qrContainer'),

  testModal: document.getElementById('testModal'),
  btnCloseTestModal: document.getElementById('btnCloseTestModal'),
  testTargetNumber: document.getElementById('testTargetNumber'),
  testPreviewText: document.getElementById('testPreviewText'),
  btnDispatchTest: document.getElementById('btnDispatchTest'),

  btnOpenKnowledgeModal: document.getElementById('btnOpenKnowledgeModal'),
  knowledgeModal: document.getElementById('knowledgeModal'),
  btnCloseKnowledgeModal: document.getElementById('btnCloseKnowledgeModal'),
  knowledgeSearchInput: document.getElementById('knowledgeSearchInput'),
  knowledgeCountText: document.getElementById('knowledgeCountText'),
  knowledgeListContainer: document.getElementById('knowledgeListContainer'),
};

// ---------------- Initialization ----------------
document.addEventListener('DOMContentLoaded', () => {
  initSSE();
  fetchCsvList();
  fetchSendersList();
  fetchDbStats();
  setupEventListeners();
});

// ---------------- Server-Sent Events (SSE) ----------------
function initSSE() {
  const eventSource = new EventSource('/api/events');

  eventSource.onopen = () => {
    appendLog('info', 'Live event stream connected.');
  };

  eventSource.addEventListener('log', e => {
    const data = JSON.parse(e.data);
    appendLog(data.type, data.text, data.timestamp);
  });

  eventSource.addEventListener('sender:update', e => {
    const data = JSON.parse(e.data);
    handleSenderUpdate(data);
  });

  eventSource.addEventListener('research:progress', e => {
    const data = JSON.parse(e.data);
    state.progressCurrent = data.current;
    state.progressTotal = data.total;
    updateProgress(`Researching: ${data.businessName}`, data.current, data.total);
  });

  eventSource.addEventListener('research:wait', e => {
    const data = JSON.parse(e.data);
    appendLog('warn', `⏳ ${data.message}`);
    updateProgress(`Rate Limit Wait: ${data.waitSeconds}s...`, state.progressCurrent, state.progressTotal);
  });

  eventSource.addEventListener('research:item_complete', e => {
    const data = JSON.parse(e.data);
    const match = state.rows.find(r => {
      const p = (r._phone || r['Phone Number'] || r.Phone || '').replace(/\D/g, '');
      const dp = String(data.phone || '').replace(/\D/g, '');
      const name = r._businessName || r['Business Name'] || r.Name || '';
      return (p && dp && p === dp) || name === data.businessName;
    });

    if (match) {
      if (data.sector) {
        match.sector = data.sector;
        match._sector = data.sector;
        match.Sector = data.sector;
      }
      match.Brand_Persona = data.brandPersona;
      match.Research_Notes = data.researchNotes;
      match.Custom_Message = data.customMessage;
      match._previewMessage = data.customMessage;
      renderTable();
      updateStatsFromRows();
    }
  });

  eventSource.addEventListener('research:completed', e => {
    const data = JSON.parse(e.data);
    setResearchRunning(false);
    hideProgress();
    if (data.stats) updateStatsDisplay(data.stats);
    fetchDbStats();
    appendLog('success', `AI Research completed! (${data.processed}/${data.total})`);
  });

  eventSource.addEventListener('campaign:progress', e => {
    const data = JSON.parse(e.data);
    updateProgress(`Delivering to ${data.businessName}...`, data.current, data.total);
    const match = state.rows.find(r => {
      const p = (r._phone || r['Phone Number'] || r.Phone || '').replace(/\D/g, '');
      const dp = String(data.phone || '').replace(/\D/g, '');
      return p && dp && p === dp;
    });
    if (match) {
      match.Status = data.status;
      renderTable();
    }
    if (data.stats) updateStatsDisplay(data.stats);
  });

  eventSource.addEventListener('campaign:completed', e => {
    const data = JSON.parse(e.data);
    setCampaignRunning(false);
    hideProgress();
    if (data.stats) updateStatsDisplay(data.stats);
    appendLog('success', `Campaign finished! Delivered: ${data.sent} of ${data.total}`);
  });

  eventSource.onerror = () => {
    appendLog('warn', 'Event stream disconnected. Reconnecting...');
  };
}

// ---------------- Log Stream Viewer ----------------
function appendLog(type, text, timeStr) {
  const time = timeStr || new Date().toLocaleTimeString();
  const div = document.createElement('div');
  div.className = `log-line ${type}`;
  div.innerHTML = `<span class="log-time">[${time}]</span> ${escapeHtml(text)}`;
  el.consoleBox.appendChild(div);
  el.consoleBox.scrollTop = el.consoleBox.scrollHeight;
}

function escapeHtml(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ---------------- CSV Management ----------------
async function fetchCsvList() {
  try {
    const res = await fetch('/api/csvs');
    const data = await res.json();
    if (data.success && data.csvs) {
      state.csvs = data.csvs;
      el.csvSelect.innerHTML = '';
      if (data.csvs.length === 0) {
        el.csvSelect.innerHTML = '<option value="">No CSV files found. Upload one below.</option>';
        return;
      }

      data.csvs.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.filename;
        const sizeKb = Math.round(c.sizeBytes / 1024);
        opt.textContent = `${c.filename} (${sizeKb} KB - ${c.location})`;
        el.csvSelect.appendChild(opt);
      });

      const targetCsv = state.activeCsv || data.csvs[0].filename;
      el.csvSelect.value = targetCsv;
      loadActiveCsv(targetCsv);
    }
  } catch (err) {
    appendLog('error', `Failed to fetch CSV list: ${err.message}`);
  }
}

async function loadActiveCsv(filename) {
  if (!filename) return;
  state.activeCsv = filename;
  appendLog('info', `Loading CSV file: "${filename}"...`);

  try {
    const res = await fetch(`/api/csv/load?file=${encodeURIComponent(filename)}`);
    const data = await res.json();
    if (data.success) {
      state.rows = data.rows;
      state.stats = data.stats;
      updateStatsDisplay(data.stats);
      applyFilterAndRender();
      appendLog('success', `Loaded ${data.rows.length} leads from "${filename}".`);
    } else {
      appendLog('error', `Error loading CSV: ${data.error}`);
    }
  } catch (err) {
    appendLog('error', `Network error loading CSV: ${err.message}`);
  }
}

function updateStatsDisplay(stats) {
  if (!stats) return;
  el.statTotal.textContent = stats.total;
  el.statResearched.textContent = `${stats.researched} (${stats.researchedPercent}%)`;
  el.statPending.textContent = stats.pending;
  el.statSent.textContent = stats.sent;
  el.statDuplicates.textContent = stats.duplicates;
}

function updateStatsFromRows() {
  let researched = 0;
  state.rows.forEach(r => {
    if (r.Custom_Message && String(r.Custom_Message).trim()) researched++;
  });
  const percent = state.rows.length > 0 ? Math.round((researched / state.rows.length) * 100) : 0;
  el.statResearched.textContent = `${researched} (${percent}%)`;
}

// ---------------- Sender Management ----------------
async function fetchSendersList() {
  try {
    const res = await fetch('/api/senders');
    const data = await res.json();
    if (data.success && data.senders) {
      state.senders = data.senders;
      el.senderSelect.innerHTML = '';

      if (data.senders.length === 0) {
        const opt = document.createElement('option');
        opt.value = 'default';
        opt.textContent = 'Default Session (Not Connected)';
        el.senderSelect.appendChild(opt);
      } else {
        data.senders.forEach(s => {
          const opt = document.createElement('option');
          opt.value = s.senderId;
          const statusIcon = s.status === 'ready' ? '🟢' : (s.status.includes('ready') ? '🟡' : '⚪');
          opt.textContent = `${statusIcon} ${s.phone || s.senderId} [${s.status}]`;
          el.senderSelect.appendChild(opt);
        });
      }

      updateSenderUI();
    }
  } catch (err) {
    appendLog('error', `Failed to load senders: ${err.message}`);
  }
}

function updateSenderUI() {
  const current = state.senders.find(s => s.senderId === state.activeSenderId);
  const isReady = current && current.status === 'ready';

  if (isReady) {
    el.currentSenderDot.className = 'status-indicator green';
    el.currentSenderLabel.textContent = `Connected: ${current.phone || current.senderId}`;
    el.senderStatusDot.className = 'pulse-dot green';
    el.senderStatusText.innerHTML = `WhatsApp: <strong>${current.phone || current.senderId} (Ready)</strong>`;
    el.btnDisconnectSender.style.display = 'inline-flex';
  } else if (current && (current.status === 'qr_ready' || current.status === 'pairing_ready')) {
    el.currentSenderDot.className = 'status-indicator yellow';
    el.currentSenderLabel.textContent = `Pairing needed for ${current.phone || current.senderId}`;
    el.senderStatusDot.className = 'pulse-dot warning';
    el.senderStatusText.innerHTML = `WhatsApp: <strong>Pairing Needed</strong>`;
    el.btnDisconnectSender.style.display = 'inline-flex';
  } else {
    el.currentSenderDot.className = 'status-indicator gray';
    el.currentSenderLabel.textContent = 'Disconnected - Click "Link via Phone" or "Scan QR"';
    el.senderStatusDot.className = 'pulse-dot gray';
    el.senderStatusText.innerHTML = `WhatsApp: <strong>Disconnected</strong>`;
    el.btnDisconnectSender.style.display = 'none';
  }
}

function handleSenderUpdate(data) {
  let sender = state.senders.find(s => s.senderId === data.senderId);
  if (!sender) {
    sender = { senderId: data.senderId, status: data.status };
    state.senders.push(sender);
  }
  sender.status = data.status;

  if (data.qrDataUrl) {
    sender.qrDataUrl = data.qrDataUrl;
    el.qrContainer.innerHTML = `<img src="${data.qrDataUrl}" alt="WhatsApp QR Code" />`;
  }
  if (data.pairingCode) {
    sender.pairingCode = data.pairingCode;
    el.pairingCodeDigits.textContent = data.pairingCode;
    el.pairingCodeDisplay.style.display = 'block';
  }

  fetchSendersList();
}

// ---------------- Leads Table & Search Filtering ----------------
function getSectorBadge(sector) {
  const s = String(sector || 'general').toLowerCase();
  if (s === 'clinic') {
    return `<span class="badge" style="background:rgba(16, 185, 129, 0.15); border:1px solid rgba(16, 185, 129, 0.4); color:#34d399; font-weight:600; font-size:0.75rem;">🩺 Clinic</span>`;
  } else if (s === 'realestate') {
    return `<span class="badge" style="background:rgba(14, 165, 233, 0.15); border:1px solid rgba(14, 165, 233, 0.4); color:#38bdf8; font-weight:600; font-size:0.75rem;">🏢 Real Estate</span>`;
  } else if (s === 'jewellery') {
    return `<span class="badge" style="background:rgba(245, 158, 11, 0.15); border:1px solid rgba(245, 158, 11, 0.4); color:#fbbf24; font-weight:600; font-size:0.75rem;">💎 Jewellery</span>`;
  } else if (s === 'salon_spa') {
    return `<span class="badge" style="background:rgba(236, 72, 153, 0.15); border:1px solid rgba(236, 72, 153, 0.4); color:#f472b6; font-weight:600; font-size:0.75rem;">💇 Salon/Spa</span>`;
  } else if (s === 'fitness') {
    return `<span class="badge" style="background:rgba(249, 115, 22, 0.15); border:1px solid rgba(249, 115, 22, 0.4); color:#fb923c; font-weight:600; font-size:0.75rem;">🏋️ Fitness</span>`;
  }
  return `<span class="badge" style="background:rgba(148, 163, 184, 0.15); border:1px solid rgba(148, 163, 184, 0.3); color:#94a3b8; font-weight:600; font-size:0.75rem;">💼 General B2B</span>`;
}

function applyFilterAndRender() {
  const query = state.searchQuery.toLowerCase().trim();
  const filter = state.activeFilter;
  const sectorFilter = state.activeSector || 'all';

  state.filteredRows = state.rows.filter((r, idx) => {
    const bizName = r._businessName || r['Business Name'] || r.Name || '';
    const phone = r._phone || r['Phone Number'] || r.Phone || '';
    const address = r._address || r.Address || r['Area / Locality'] || '';
    const rowSector = (r._sector || r.sector || r.Sector || 'general').toLowerCase();

    // Sector tab filter
    if (sectorFilter !== 'all' && rowSector !== sectorFilter) {
      return false;
    }

    // Search query filter
    if (query) {
      const hay = `${bizName} ${phone} ${address} ${rowSector} ${r['Brand_Persona'] || ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }

    // Category filter tab
    const hasCustom = r.Custom_Message && String(r.Custom_Message).trim();
    if (filter === 'needs_research') return !hasCustom;
    if (filter === 'researched') return !!hasCustom;
    if (filter === 'pending') return r.Status === 'Pending';
    if (filter === 'sent') return r.Status === 'Sent';
    if (filter === 'duplicates') return r.Status === 'Duplicate';

    return true;
  });

  renderTable();
}

function renderTable() {
  el.leadsTableBody.innerHTML = '';
  const rows = state.filteredRows;

  if (rows.length === 0) {
    el.leadsTableBody.innerHTML = `<tr><td colspan="9" class="text-center py-4 text-muted">No leads matching current filter.</td></tr>`;
    el.tableCountText.textContent = `Showing 0 of ${state.rows.length} leads`;
    return;
  }

  const fragment = document.createDocumentFragment();
  rows.forEach((r, idx) => {
    const tr = document.createElement('tr');

    const originalIdx = state.rows.indexOf(r);
    const hasCustom = r.Custom_Message && String(r.Custom_Message).trim();
    const personaBadge = r.Brand_Persona
      ? `<span class="badge badge-persona">${escapeHtml(r.Brand_Persona)}</span>`
      : `<span class="badge" style="background:#1e293b; color:#94a3b8;">Pending Research</span>`;

    let statusClass = 'badge-pending';
    if (r.Status === 'Sent') statusClass = 'badge-sent';
    else if (r.Status === 'Duplicate') statusClass = 'badge-duplicate';
    else if (r.Status === 'Failed') statusClass = 'badge-duplicate';

    const cleanBizName = r._cleanName || r._businessName || r['Business Name'] || r.Name || 'Client';
    const location = r._address || r.Address || r['Area / Locality'] || '';
    const phone = r._displayPhone || r['Phone Number'] || r.Phone || '';
    const ratingStar = (r._rating || r.Rating || '5.0') + '★';
    const sectorBadge = getSectorBadge(r._sector || r.sector || r.Sector);
    const notesExcerpt = r.Research_Notes ? escapeHtml(r.Research_Notes) : (hasCustom ? 'AI personalized' : 'Rule-based template');

    tr.innerHTML = `
      <td>${idx + 1}</td>
      <td>
        <strong>${escapeHtml(cleanBizName)}</strong>
        <div style="font-size:0.75rem; color:#94a3b8;">${escapeHtml(location)}</div>
      </td>
      <td>${sectorBadge}</td>
      <td><span style="color:#fbbf24; font-weight:700;">${ratingStar}</span></td>
      <td><code>${escapeHtml(phone)}</code></td>
      <td>${personaBadge}</td>
      <td style="max-width:280px; font-size:0.8rem; color:#cbd5e1;" title="${notesExcerpt}">
        ${notesExcerpt.length > 70 ? notesExcerpt.substring(0, 70) + '...' : notesExcerpt}
      </td>
      <td><span class="badge ${statusClass}">${escapeHtml(r.Status || 'Pending')}</span></td>
      <td style="text-align:center;">
        <button class="btn btn-secondary btn-sm btn-preview-lead" data-index="${originalIdx}">
          Preview & Edit
        </button>
      </td>
    `;
    fragment.appendChild(tr);
  });

  el.leadsTableBody.appendChild(fragment);
  el.tableCountText.textContent = `Showing ${rows.length} of ${state.rows.length} leads`;

  document.querySelectorAll('.btn-preview-lead').forEach(btn => {
    btn.addEventListener('click', e => {
      const index = parseInt(e.currentTarget.getAttribute('data-index'), 10);
      openMessageModal(index);
    });
  });
}

// ---------------- Message Preview & Editor Modal ----------------
function openMessageModal(rowIndex) {
  state.activeRowIndex = rowIndex;
  const row = state.rows[rowIndex];
  if (!row) return;

  const cleanBizName = row._cleanName || row._businessName || row['Business Name'] || row.Name || 'Client';
  const phone = row._displayPhone || row['Phone Number'] || row.Phone || '';
  const currentMsg = row.Custom_Message || row._previewMessage || '';
  const location = row._address || row.Address || row['Area / Locality'] || 'N/A';

  el.modalBizName.textContent = cleanBizName;
  el.modalBizPhone.textContent = `Phone: ${phone} | Area: ${location}`;
  el.waPreviewRecipient.textContent = cleanBizName;

  el.modalPersonaBadge.textContent = row.Brand_Persona || 'Template Fallback';
  el.modalSpecialtiesText.textContent = row.Specialties_Found || 'General Practice / Business Catalog';
  el.modalNotesText.textContent = row.Research_Notes || 'Rule-based template fallback. Run AI Research to get live Google findings.';

  el.customMessageEditor.value = currentMsg;
  renderWhatsAppText(currentMsg);

  el.messageModal.style.display = 'flex';
}

function renderWhatsAppText(text) {
  let formatted = escapeHtml(text)
    .replace(/\*([^*]+)\*/g, '<strong>$1</strong>')
    .replace(/^• /gm, '• ')
    .replace(/\n/g, '<br>');
  el.waMessageTextRender.innerHTML = formatted;
}

// ---------------- RAG Knowledge Base ----------------
async function fetchKnowledge(searchQuery = '') {
  if (!el.knowledgeListContainer) return;
  el.knowledgeListContainer.innerHTML = '<div style="color:#94a3b8; text-align:center; padding:1.5rem;">Searching knowledge base...</div>';
  
  try {
    const url = searchQuery && searchQuery.trim()
      ? `/api/knowledge/search?q=${encodeURIComponent(searchQuery.trim())}`
      : '/api/knowledge';
    
    const res = await fetch(url);
    const data = await res.json();
    
    let items = [];
    if (data.items) {
      items = data.items;
    } else if (data.caseStudy) {
      items = [data.caseStudy];
    }
    
    if (el.knowledgeCountText) {
      el.knowledgeCountText.textContent = `${items.length} Case Studies & Solutions`;
    }
    el.knowledgeListContainer.innerHTML = '';
    
    if (items.length === 0) {
      el.knowledgeListContainer.innerHTML = '<div style="color:#94a3b8; text-align:center; padding:1.5rem;">No matching case studies found.</div>';
      return;
    }
    
    items.forEach(item => {
      const card = document.createElement('div');
      card.style.cssText = 'background:#0f172a; border:1px solid #334155; border-radius:8px; padding:14px;';
      
      const metricsHtml = item.metrics
        ? `<div style="background:rgba(16, 185, 129, 0.15); border:1px solid rgba(16, 185, 129, 0.3); color:#34d399; font-size:0.75rem; padding:4px 8px; border-radius:4px; font-weight:600; margin-top:8px;">📈 ${escapeHtml(item.metrics)}</div>`
        : '';
        
      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:flex-start;">
          <h4 style="margin:0 0 4px 0; color:#f8fafc; font-size:0.95rem;">${escapeHtml(item.title)}</h4>
          <span class="badge" style="background:#1e293b; color:#c084fc; font-size:0.7rem; text-transform:uppercase;">${escapeHtml(item.sector)}</span>
        </div>
        <p style="margin:4px 0 0 0; color:#cbd5e1; font-size:0.8rem; line-height:1.4;">${escapeHtml(item.summary)}</p>
        ${metricsHtml}
        <div style="margin-top:8px; font-size:0.7rem; color:#64748b;">
          Tags: <code>${escapeHtml(item.tags || '')}</code>
        </div>
      `;
      el.knowledgeListContainer.appendChild(card);
    });
  } catch (err) {
    el.knowledgeListContainer.innerHTML = `<div style="color:#f87171; text-align:center; padding:1rem;">Error loading knowledge: ${err.message}</div>`;
  }
}

// ---------------- SQLite Database Stats ----------------
async function fetchDbStats() {
  try {
    const res = await fetch('/api/stats');
    const data = await res.json();
    if (data.success && data.stats && el.dbStatusText) {
      el.dbStatusText.innerHTML = `SQLite DB: <strong>${data.stats.total} Leads</strong> (${data.stats.researched} Researched)`;
    }
  } catch (e) {}
}

// ---------------- Event Listeners ----------------
function setupEventListeners() {
  // Knowledge Base Modal
  if (el.btnOpenKnowledgeModal) {
    el.btnOpenKnowledgeModal.addEventListener('click', () => {
      el.knowledgeModal.style.display = 'flex';
      fetchKnowledge();
    });
    el.btnCloseKnowledgeModal.addEventListener('click', () => {
      el.knowledgeModal.style.display = 'none';
    });
    el.knowledgeSearchInput.addEventListener('input', e => {
      fetchKnowledge(e.target.value);
    });
  }

  // Export Menu Toggle
  if (el.btnExportMenu && el.exportMenu) {
    el.btnExportMenu.addEventListener('click', e => {
      e.stopPropagation();
      const isVisible = el.exportMenu.style.display === 'block';
      el.exportMenu.style.display = isVisible ? 'none' : 'block';
    });
    document.addEventListener('click', () => {
      el.exportMenu.style.display = 'none';
    });
  }

  el.csvSelect.addEventListener('change', e => {
    if (e.target.value) loadActiveCsv(e.target.value);
  });

  el.btnRefreshCsvs.addEventListener('click', () => {
    fetchCsvList();
  });

  // Dropzone
  el.dropzone.addEventListener('click', () => el.fileInput.click());
  el.dropzone.addEventListener('dragover', e => {
    e.preventDefault();
    el.dropzone.classList.add('dragover');
  });
  el.dropzone.addEventListener('dragleave', () => el.dropzone.classList.remove('dragover'));
  el.dropzone.addEventListener('drop', e => {
    e.preventDefault();
    el.dropzone.classList.remove('dragover');
    if (e.dataTransfer.files.length > 0) {
      handleCsvUpload(e.dataTransfer.files[0]);
    }
  });
  el.fileInput.addEventListener('change', e => {
    if (e.target.files.length > 0) {
      handleCsvUpload(e.target.files[0]);
    }
  });

  // Senders
  el.senderSelect.addEventListener('change', e => {
    state.activeSenderId = e.target.value;
    updateSenderUI();
  });

  el.btnRefreshSenders.addEventListener('click', () => {
    fetchSendersList();
  });

  // Pairing Modal
  el.btnOpenPairingModal.addEventListener('click', () => {
    el.pairingModal.style.display = 'flex';
    el.pairingCodeDisplay.style.display = 'none';
    el.pairingPhoneInput.value = state.activeSenderId !== 'default' ? state.activeSenderId : '';
  });
  el.btnClosePairingModal.addEventListener('click', () => {
    el.pairingModal.style.display = 'none';
  });

  el.btnRequestPairingCode.addEventListener('click', async () => {
    const phone = el.pairingPhoneInput.value.trim().replace(/\D/g, '');
    if (!phone || phone.length < 10) {
      alert('Please enter a valid phone number (at least 10 digits).');
      return;
    }

    el.btnRequestPairingCode.disabled = true;
    el.btnRequestPairingCode.textContent = 'Requesting 8-Digit Code...';
    appendLog('info', `Requesting WhatsApp pairing code for ${phone}...`);

    try {
      const res = await fetch('/api/senders/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senderId: phone, pairingNumber: phone }),
      });
      const data = await res.json();
      if (data.success) {
        state.activeSenderId = phone;
        appendLog('info', `Waiting for pairing code from WhatsApp servers for ${phone}...`);
      } else {
        alert(`Error: ${data.error}`);
      }
    } catch (err) {
      alert(`Request failed: ${err.message}`);
    } finally {
      el.btnRequestPairingCode.disabled = false;
      el.btnRequestPairingCode.textContent = 'Get 8-Digit Pairing Code';
    }
  });

  // QR Modal
  el.btnOpenQrModal.addEventListener('click', async () => {
    el.qrModal.style.display = 'flex';
    el.qrContainer.innerHTML = '<div class="qr-loading">Generating QR code...</div>';

    try {
      await fetch('/api/senders/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senderId: state.activeSenderId }),
      });
    } catch (err) {
      appendLog('error', `Failed to generate QR: ${err.message}`);
    }
  });
  el.btnCloseQrModal.addEventListener('click', () => {
    el.qrModal.style.display = 'none';
  });

  // Disconnect
  el.btnDisconnectSender.addEventListener('click', async () => {
    if (!confirm(`Are you sure you want to disconnect sender "${state.activeSenderId}"?`)) return;
    try {
      await fetch('/api/senders/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senderId: state.activeSenderId }),
      });
      fetchSendersList();
    } catch (err) {
      appendLog('error', `Disconnect error: ${err.message}`);
    }
  });

  // Message Editor
  el.customMessageEditor.addEventListener('input', e => {
    renderWhatsAppText(e.target.value);
  });

  el.btnSaveEditedMessage.addEventListener('click', async () => {
    if (state.activeRowIndex === null) return;
    const newText = el.customMessageEditor.value.trim();
    const row = state.rows[state.activeRowIndex];

    try {
      el.btnSaveEditedMessage.disabled = true;
      el.btnSaveEditedMessage.textContent = 'Saving...';

      const res = await fetch('/api/csv/update-row', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: state.activeCsv,
          rowIndex: state.activeRowIndex,
          customMessage: newText,
        }),
      });

      const data = await res.json();
      if (data.success) {
        row.Custom_Message = newText;
        row._previewMessage = newText;
        renderTable();
        updateStatsFromRows();
        const bizName = row._businessName || row['Business Name'] || row.Name || 'Client';
        appendLog('success', `Saved customized message for "${bizName}"`);
        el.messageModal.style.display = 'none';
      } else {
        alert(`Error saving message: ${data.error}`);
      }
    } catch (err) {
      alert(`Save failed: ${err.message}`);
    } finally {
      el.btnSaveEditedMessage.disabled = false;
      el.btnSaveEditedMessage.textContent = 'Save to CSV';
    }
  });

  el.btnCloseMessageModal.addEventListener('click', () => {
    el.messageModal.style.display = 'none';
  });

  // Sector filter tabs
  if (el.sectorTabs) {
    el.sectorTabs.querySelectorAll('.sector-btn').forEach(btn => {
      btn.addEventListener('click', e => {
        el.sectorTabs.querySelectorAll('.sector-btn').forEach(b => {
          b.classList.remove('active');
          b.style.background = 'transparent';
          b.style.color = '#94a3b8';
          b.style.borderColor = '#334155';
        });
        const target = e.currentTarget;
        target.classList.add('active');
        target.style.background = '#3b82f6';
        target.style.color = '#fff';
        target.style.borderColor = '#3b82f6';
        state.activeSector = target.getAttribute('data-sector');
        applyFilterAndRender();
      });
    });
  }

  // Filter tabs
  el.filterTabs.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      el.filterTabs.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      state.activeFilter = e.target.getAttribute('data-filter');
      applyFilterAndRender();
    });
  });

  // Search input
  el.searchInput.addEventListener('input', e => {
    state.searchQuery = e.target.value;
    applyFilterAndRender();
  });

  // Clear Logs
  el.btnClearLogs.addEventListener('click', () => {
    el.consoleBox.innerHTML = '';
  });

  // Start AI Research
  el.btnStartResearch.addEventListener('click', async () => {
    if (!state.activeCsv) {
      alert('Please select or upload a CSV file first.');
      return;
    }

    const limit = el.researchLimit.value;
    const force = el.chkForceResearch.checked;
    const engine = el.researchEngine ? el.researchEngine.value : 'chrome';
    const visible = el.chkShowChrome ? el.chkShowChrome.checked : false;

    setResearchRunning(true);
    showProgress(`Starting ${engine === 'chrome' ? 'Chrome' : 'Gemini'} Research...`);

    try {
      const res = await fetch('/api/research/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: state.activeCsv,
          limit,
          force,
          engine,
          visible,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        alert(data.error);
        setResearchRunning(false);
        hideProgress();
      }
    } catch (err) {
      alert(`Research start failed: ${err.message}`);
      setResearchRunning(false);
      hideProgress();
    }
  });

  el.btnStopResearch.addEventListener('click', async () => {
    await fetch('/api/research/stop', { method: 'POST' });
    setResearchRunning(false);
    hideProgress();
  });

  // Start Campaign
  el.btnStartCampaign.addEventListener('click', async () => {
    if (!state.activeCsv) {
      alert('Please select a CSV file first.');
      return;
    }
    const current = state.senders.find(s => s.senderId === state.activeSenderId);
    if (!current || current.status !== 'ready') {
      alert('Your selected WhatsApp sender is not connected! Please link via Phone Number or QR first.');
      return;
    }

    const limit = el.sendLimit.value;
    const minDelay = el.minDelayInput.value;
    const maxDelay = el.maxDelayInput.value;

    if (!confirm(`Confirm Outreach Launch:\n\nSend WhatsApp messages to up to ${limit} leads from sender "${state.activeSenderId}" with safety delay ${minDelay}s - ${maxDelay}s?`)) {
      return;
    }

    setCampaignRunning(true);
    showProgress('Starting Campaign...');

    try {
      const res = await fetch('/api/campaign/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: state.activeCsv,
          senderId: state.activeSenderId,
          limit,
          minDelay,
          maxDelay,
        }),
      });
      const data = await res.json();
      if (!data.success) {
        alert(data.error);
        setCampaignRunning(false);
        hideProgress();
      }
    } catch (err) {
      alert(`Campaign start failed: ${err.message}`);
      setCampaignRunning(false);
      hideProgress();
    }
  });

  el.btnStopCampaign.addEventListener('click', async () => {
    await fetch('/api/campaign/stop', { method: 'POST' });
    setCampaignRunning(false);
    hideProgress();
  });

  // Test Modal
  el.btnOpenTestModal.addEventListener('click', () => {
    const sample = state.rows[0] || {};
    el.testPreviewText.textContent = sample.Custom_Message || sample._previewMessage || 'No sample message available.';
    el.testModal.style.display = 'flex';
  });
  el.btnSendSingleTest.addEventListener('click', () => {
    if (state.activeRowIndex !== null) {
      const row = state.rows[state.activeRowIndex];
      el.testPreviewText.textContent = el.customMessageEditor.value;
    }
    el.messageModal.style.display = 'none';
    el.testModal.style.display = 'flex';
  });
  el.btnCloseTestModal.addEventListener('click', () => {
    el.testModal.style.display = 'none';
  });

  el.btnDispatchTest.addEventListener('click', async () => {
    const target = el.testTargetNumber.value.trim().replace(/\D/g, '');
    if (!target || target.length < 10) {
      alert('Please enter a valid WhatsApp phone number for the test.');
      return;
    }
    const current = state.senders.find(s => s.senderId === state.activeSenderId);
    if (!current || current.status !== 'ready') {
      alert('Your selected sender is not connected. Connect WhatsApp first.');
      return;
    }

    el.btnDispatchTest.disabled = true;
    el.btnDispatchTest.textContent = 'Sending Test...';

    try {
      const res = await fetch('/api/campaign/test-send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderId: state.activeSenderId,
          testNumber: target,
          messageText: el.testPreviewText.textContent,
        }),
      });
      const data = await res.json();
      if (data.success) {
        alert(`✓ Test message sent successfully to ${target}!`);
        el.testModal.style.display = 'none';
      } else {
        alert(`Error sending test message: ${data.error}`);
      }
    } catch (err) {
      alert(`Test failed: ${err.message}`);
    } finally {
      el.btnDispatchTest.disabled = false;
      el.btnDispatchTest.textContent = 'Send WhatsApp Test Message';
    }
  });
}

// ---------------- CSV Upload Handler ----------------
async function handleCsvUpload(file) {
  if (!file || !file.name.toLowerCase().endsWith('.csv')) {
    alert('Please select a valid .csv file.');
    return;
  }

  appendLog('info', `Uploading "${file.name}"...`);
  const formData = new FormData();
  formData.append('csvFile', file);

  try {
    const res = await fetch('/api/csv/upload', {
      method: 'POST',
      body: formData,
    });
    const data = await res.json();
    if (data.success) {
      appendLog('success', `Uploaded "${data.filename}" successfully (${data.rowsCount} leads).`);
      await fetchCsvList();
      el.csvSelect.value = data.filename;
      loadActiveCsv(data.filename);
    } else {
      alert(`Upload error: ${data.error}`);
    }
  } catch (err) {
    alert(`Failed to upload: ${err.message}`);
  }
}

// ---------------- Progress Helpers ----------------
function showProgress(label) {
  el.progressBarContainer.style.display = 'block';
  el.progressLabel.textContent = label;
  el.progressCount.textContent = '0 / 0';
  el.progressBar.style.width = '0%';
}

function updateProgress(label, current, total) {
  el.progressLabel.textContent = label;
  el.progressCount.textContent = `${current} / ${total}`;
  const pct = total > 0 ? Math.round((current / total) * 100) : 0;
  el.progressBar.style.width = `${pct}%`;
}

function hideProgress() {
  setTimeout(() => {
    el.progressBarContainer.style.display = 'none';
  }, 1500);
}

function setResearchRunning(running) {
  state.researchRunning = running;
  if (running) {
    el.btnStartResearch.disabled = true;
    el.researchBtnText.textContent = 'Researching...';
    el.btnStopResearch.style.display = 'inline-flex';
  } else {
    el.btnStartResearch.disabled = false;
    el.researchBtnText.textContent = 'Run AI Google Research';
    el.btnStopResearch.style.display = 'none';
  }
}

function setCampaignRunning(running) {
  state.campaignRunning = running;
  if (running) {
    el.btnStartCampaign.disabled = true;
    el.campaignBtnText.textContent = 'Sending Campaign...';
    el.btnStopCampaign.style.display = 'inline-flex';
  } else {
    el.btnStartCampaign.disabled = false;
    el.campaignBtnText.textContent = 'Start Campaign';
    el.btnStopCampaign.style.display = 'none';
  }
}
