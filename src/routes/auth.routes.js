const express = require('express');
const { AuthService } = require('../services/AuthService');
const {
  clearSessionCookie,
  getCookie,
  requireAuth,
  requireRole,
  requireSameOrigin,
  setSessionCookie,
} = require('../middleware/auth');

const router = express.Router();
const loginAttempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

function isRateLimited(key) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.expiresAt <= now) {
    loginAttempts.set(key, { count: 0, expiresAt: now + WINDOW_MS });
    return false;
  }
  return entry.count >= MAX_ATTEMPTS;
}

function recordFailure(key) {
  const entry = loginAttempts.get(key) || { count: 0, expiresAt: Date.now() + WINDOW_MS };
  entry.count += 1;
  loginAttempts.set(key, entry);
}

router.post('/register', requireSameOrigin, async (req, res) => {
  try {
    const body = req.body || {};
    const email = String(body.email || '').trim().toLowerCase();
    const displayName = email.split('@')[0] || 'User';
    const user = await AuthService.createUser({
      email,
      displayName,
      password: body.password,
      role: 'agent',
    });
    const session = await AuthService.login(email, body.password);
    setSessionCookie(res, session.token);
    res.status(201).json({
      success: true,
      user: session.user,
      csrfToken: session.csrfToken,
    });
  } catch (err) {
    if (err.errcode === 2067 || err.code === 'SQLITE_CONSTRAINT_UNIQUE' || String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ success: false, error: 'An account with that email already exists.' });
    }
    res.status(400).json({ success: false, error: err.message });
  }
});

router.post('/login', requireSameOrigin, async (req, res) => {
  const body = req.body || {};
  const email = String(body.email || '').trim().toLowerCase();
  const key = req.ip;
  if (isRateLimited(key)) {
    return res.status(429).json({ success: false, error: 'Too many sign-in attempts. Try again in 15 minutes.' });
  }

  const session = await AuthService.login(email, body.password);
  if (!session) {
    recordFailure(key);
    return res.status(401).json({ success: false, error: 'Email or password is incorrect.' });
  }

  loginAttempts.delete(key);
  setSessionCookie(res, session.token);
  res.json({
    success: true,
    user: session.user,
    csrfToken: session.csrfToken,
  });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ success: true, user: req.auth.user, csrfToken: req.auth.csrfToken });
});

router.post('/logout', requireSameOrigin, requireAuth, (req, res) => {
  AuthService.deleteSession(req.auth.token);
  clearSessionCookie(res);
  res.json({ success: true });
});

router.post('/password', requireSameOrigin, requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const changed = await AuthService.changePassword(
      req.auth.user.id,
      body.currentPassword,
      body.newPassword
    );
    if (!changed) return res.status(401).json({ success: false, error: 'Current password is incorrect.' });
    clearSessionCookie(res);
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.get('/users', requireAuth, requireRole('admin'), (req, res) => {
  res.json({ success: true, users: AuthService.listUsers() });
});

router.post('/users', requireSameOrigin, requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const user = await AuthService.createUser(req.body || {});
    res.status(201).json({ success: true, user });
  } catch (err) {
    if (err.errcode === 2067 || err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ success: false, error: 'An account with that email already exists.' });
    }
    res.status(400).json({ success: false, error: err.message });
  }
});

router.patch('/users/:id/active', requireSameOrigin, requireAuth, requireRole('admin'), (req, res) => {
  const userId = Number(req.params.id);
  const { active } = req.body;
  if (!Number.isInteger(userId) || userId <= 0 || typeof active !== 'boolean') {
    return res.status(400).json({ success: false, error: 'A valid user ID and boolean active value are required.' });
  }
  if (userId === req.auth.user.id && !active) {
    return res.status(400).json({ success: false, error: 'You cannot deactivate your own account.' });
  }
  const db = require('../db/connection');
  const target = db.prepare('SELECT role FROM users WHERE id = ?').get(userId);
  if (!target) return res.status(404).json({ success: false, error: 'User not found.' });
  if (!active && target.role === 'admin') {
    const activeAdmins = db.prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND active = 1").get().count;
    if (activeAdmins <= 1) {
      return res.status(409).json({ success: false, error: 'The last active administrator cannot be deactivated.' });
    }
  }
  const result = db.prepare(
    'UPDATE users SET active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  ).run(active ? 1 : 0, userId);
  if (!result.changes) return res.status(404).json({ success: false, error: 'User not found.' });
  if (!active) AuthService.revokeUserSessions(userId);
  res.json({ success: true });
});

module.exports = router;
