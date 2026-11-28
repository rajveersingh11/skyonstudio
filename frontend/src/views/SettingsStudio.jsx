import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { Shield, Download, Sparkles, Database, Users, KeyRound } from 'lucide-react';

function Status({ ready, label }) {
  return (
    <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${ready ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'}`}>
      {label}: {ready ? 'Configured' : 'Needs setup'}
    </span>
  );
}

export function SettingsStudio() {
  const { addToast, user } = useApp();
  const [settings, setSettings] = useState(null);
  const [whatsappSession, setWhatsappSession] = useState(null);
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState({ email: '', displayName: '', password: '', role: 'agent' });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' });
  const [pairingMode, setPairingMode] = useState('qr');
  const [pairingPhone, setPairingPhone] = useState('');
  const [sessionLoading, setSessionLoading] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshUsers = async () => {
    if (user?.role !== 'admin') return;
    const result = await api.getUsers();
    setUsers(result.users);
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      user?.role === 'admin' ? api.getSettingsStatus() : Promise.resolve(null),
      user?.role === 'admin' ? api.getUsers() : Promise.resolve(null),
      user?.role === 'admin' ? api.getWhatsAppSession() : Promise.resolve(null),
    ]).then(([settingsResult, usersResult, sessionResult]) => {
      if (!active) return;
      setSettings(settingsResult?.settings || null);
      setUsers(usersResult?.users || []);
      setWhatsappSession(sessionResult?.session || null);
    }).catch(err => {
      if (active) addToast(`Could not load settings: ${err.message}`, 'error');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [user?.role]);

  useEffect(() => {
    if (user?.role !== 'admin' ||
        !['connecting', 'qr', 'pairing_code', 'authenticated'].includes(whatsappSession?.state)) return undefined;
    let active = true;
    const timer = window.setInterval(() => {
      api.getWhatsAppSession()
        .then(result => {
          if (active) setWhatsappSession(result.session);
        })
        .catch(err => {
          if (!active) return;
          window.clearInterval(timer);
          setWhatsappSession(current => ({
            ...current,
            state: 'error',
            error: `Could not refresh WhatsApp session: ${err.message}`,
          }));
        });
    }, 2000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user?.role, whatsappSession?.state]);

  const handleCreateUser = async event => {
    event.preventDefault();
    try {
      await api.createUser(form);
      setForm({ email: '', displayName: '', password: '', role: 'agent' });
      await refreshUsers();
      addToast('Team account created.', 'success');
    } catch (err) {
      addToast(`Could not create account: ${err.message}`, 'error');
    }
  };

  const handleToggleActive = async target => {
    try {
      await api.setUserActive(target.id, !target.active);
      await refreshUsers();
      addToast(target.active ? 'Account deactivated.' : 'Account reactivated.', 'success');
    } catch (err) {
      addToast(`Could not update account: ${err.message}`, 'error');
    }
  };

  const handleChangePassword = async event => {
    event.preventDefault();
    try {
      await api.changePassword(passwordForm.currentPassword, passwordForm.newPassword);
      setPasswordForm({ currentPassword: '', newPassword: '' });
      addToast('Password changed. Sign in again with your new password.', 'success');
      window.location.reload();
    } catch (err) {
      addToast(`Could not change password: ${err.message}`, 'error');
    }
  };

  const handleStartWhatsApp = async () => {
    setSessionLoading(true);
    try {
      const result = await api.startWhatsAppSession(pairingMode, pairingPhone);
      setWhatsappSession(result.session);
      addToast(pairingMode === 'qr' ? 'WhatsApp browser is starting. Scan its QR code when it appears.' : 'WhatsApp browser is starting. Use the pairing code on your phone.', 'info');
    } catch (err) {
      addToast(`Could not start WhatsApp login: ${err.message}`, 'error');
    } finally {
      setSessionLoading(false);
    }
  };

  const handleStopWhatsApp = async () => {
    setSessionLoading(true);
    try {
      const result = await api.stopWhatsAppSession();
      setWhatsappSession(result.session);
      addToast('WhatsApp browser stopped. The saved login was kept on this computer.', 'success');
    } catch (err) {
      addToast(`Could not stop WhatsApp session: ${err.message}`, 'error');
    } finally {
      setSessionLoading(false);
    }
  };

  const handleExportLeads = filter => {
    window.location.href = `/api/csv/export?filter=${encodeURIComponent(filter)}`;
    addToast('Preparing CSV export...', 'info');
  };

  return (
    <div className="max-w-4xl space-y-6">
      <header>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
          Studio Settings & Integrations
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
          Signed in as {user?.email}. WhatsApp pairing details are visible only to administrators.
        </p>
      </header>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
          <Shield className="h-4 w-4 text-brand-indigo dark:text-indigo-400" />
          <span>WhatsApp Web Session (Unofficial)</span>
        </div>
        {user?.role === 'admin' ? (
          loading ? <p className="text-xs text-slate-500">Checking server configuration…</p> : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Status ready={Boolean(whatsappSession?.connected)} label="WhatsApp Web session" />
                <Status ready={Boolean(settings?.appOriginConfigured)} label="Public app origin" />
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {whatsappSession?.phoneNumber
                  ? `Linked number: +${whatsappSession.phoneNumber}.`
                  : `Session status: ${whatsappSession?.state || 'disconnected'}.`}
                {' '}The browser session is saved locally in <code>.wwebjs_auth</code> and reused when you reconnect.
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                This unofficial WhatsApp Web connection may be restricted or disconnected by WhatsApp; use it only with an account you control and message people who have opted in.
              </p>
              {whatsappSession?.error && (
                <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">{whatsappSession.error}</p>
              )}
              {whatsappSession?.state === 'connecting' && (
                <p className="text-xs text-slate-500">Starting the browser session. Pairing information will appear here shortly.</p>
              )}
              {whatsappSession?.state === 'authenticated' && (
                <p className="text-xs text-slate-500">Phone linked; waiting for WhatsApp Web to finish loading.</p>
              )}
              {whatsappSession?.qrCodeDataUrl && (
                <div className="flex flex-col items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
                  <img src={whatsappSession.qrCodeDataUrl} alt="WhatsApp device-link QR code" className="h-64 w-64 rounded-lg" />
                  <p className="text-xs text-slate-600 dark:text-slate-400">On your phone, open WhatsApp → Linked devices → Link a device, then scan this code.</p>
                </div>
              )}
              {whatsappSession?.pairingCode && (
                <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                  <p className="font-mono text-lg font-bold tracking-widest text-slate-900 dark:text-slate-100">{whatsappSession.pairingCode}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">On your phone, open WhatsApp → Linked devices → Link with phone number, then enter this code.</p>
                </div>
              )}
              <div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => setPairingMode('qr')}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold ${pairingMode === 'qr' ? 'bg-brand-indigo text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}>
                    QR code
                  </button>
                  <button type="button" onClick={() => setPairingMode('phone')}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold ${pairingMode === 'phone' ? 'bg-brand-indigo text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}>
                    Phone-number code
                  </button>
                </div>
                {pairingMode === 'phone' && (
                  <input type="tel" inputMode="tel" autoComplete="tel" placeholder="Country code + phone number"
                    value={pairingPhone} onChange={event => setPairingPhone(event.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono dark:border-slate-700 dark:bg-slate-800" />
                )}
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={handleStartWhatsApp}
                    disabled={sessionLoading || ['connecting', 'qr', 'pairing_code', 'authenticated', 'ready'].includes(whatsappSession?.state)}
                    className="rounded-lg bg-brand-orange px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
                    {sessionLoading ? 'Please wait…' : `Start ${pairingMode === 'qr' ? 'QR' : 'phone'} login`}
                  </button>
                  {['connecting', 'qr', 'pairing_code', 'authenticated', 'ready'].includes(whatsappSession?.state) && (
                    <button type="button" onClick={handleStopWhatsApp} disabled={sessionLoading}
                      className="rounded-lg bg-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50 dark:bg-slate-700 dark:text-slate-200">
                      Stop browser session
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        ) : (
          <p className="text-xs text-slate-600 dark:text-slate-400">Integration configuration is visible to administrators only.</p>
        )}
      </section>

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
          <Sparkles className="h-4 w-4 text-brand-orange" />
          <span>Google Gemini AI Configuration</span>
        </div>
        {user?.role === 'admin' && settings && (
          <Status ready={settings.geminiConfigured} label={`Gemini (${settings.geminiModel})`} />
        )}
        <p className="text-xs text-slate-600 dark:text-slate-400">
          API credentials are managed only through server environment variables or your deployment secret manager. They are never editable or displayed in this browser.
        </p>
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
          <KeyRound className="h-4 w-4 text-brand-indigo dark:text-indigo-400" />
          <span>Change your password</span>
        </div>
        <form onSubmit={handleChangePassword} className="grid gap-3 sm:grid-cols-3">
          <input
            type="password"
            autoComplete="current-password"
            minLength="12"
            required
            placeholder="Current password"
            value={passwordForm.currentPassword}
            onChange={event => setPasswordForm(current => ({ ...current, currentPassword: event.target.value }))}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            type="password"
            autoComplete="new-password"
            minLength="12"
            required
            placeholder="New password (12+ characters)"
            value={passwordForm.newPassword}
            onChange={event => setPasswordForm(current => ({ ...current, newPassword: event.target.value }))}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
          <button className="rounded-lg bg-brand-indigo px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
            Update password
          </button>
        </form>
      </section>

      {user?.role === 'admin' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <Users className="h-4 w-4 text-emerald-500" />
            <span>Team accounts</span>
          </div>
          <form onSubmit={handleCreateUser} className="grid gap-3 sm:grid-cols-2">
            <input required type="text" maxLength="100" placeholder="Display name" value={form.displayName}
              onChange={event => setForm(current => ({ ...current, displayName: event.target.value }))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input required type="email" placeholder="Email" value={form.email}
              onChange={event => setForm(current => ({ ...current, email: event.target.value }))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <input required type="password" minLength="12" autoComplete="new-password" placeholder="Initial password (12+ characters)" value={form.password}
              onChange={event => setForm(current => ({ ...current, password: event.target.value }))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800" />
            <select value={form.role} onChange={event => setForm(current => ({ ...current, role: event.target.value }))}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
              <option value="agent">Agent</option>
              <option value="admin">Administrator</option>
            </select>
            <button className="rounded-lg bg-brand-orange px-3 py-2 text-xs font-semibold text-white hover:bg-brand-orange-hover sm:col-span-2">
              Create account
            </button>
          </form>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {users.map(account => (
              <div key={account.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-800 dark:text-slate-200">{account.displayName} · {account.email}</p>
                  <p className="text-slate-500">{account.role} · {account.active ? 'Active' : 'Inactive'}</p>
                </div>
                {account.id !== user.id && (
                  <button onClick={() => handleToggleActive(account)} className="rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {account.active ? 'Deactivate' : 'Reactivate'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <Database className="h-4 w-4 text-emerald-500" />
        <span className="mr-auto text-sm font-bold text-slate-900 dark:text-slate-100">Lead data exports</span>
        <button onClick={() => handleExportLeads('all')} className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300">
          <Download className="h-4 w-4" /> All leads
        </button>
        <button onClick={() => handleExportLeads('sent')} className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300">
          <Download className="h-4 w-4" /> Sent leads
        </button>
      </section>
    </div>
  );
}
