const crypto = require('node:crypto');
const { promisify } = require('node:util');
const db = require('../db/connection');

const scrypt = promisify(crypto.scrypt);
const SESSION_DURATION_MS = 12 * 60 * 60 * 1000;

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(String(left || ''));
  const rightBuffer = Buffer.from(String(right || ''));
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

class AuthService {
  static async hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
    const derived = await scrypt(password, salt, 64);
    return { hash: derived.toString('hex'), salt };
  }

  static async verifyPassword(user, password) {
    const { hash } = await this.hashPassword(password, user.password_salt);
    return safeEqual(hash, user.password_hash);
  }

  static async createUser(userInput = {}) {
    const { email, displayName, password, role = 'agent' } = userInput;
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const name = String(displayName || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new Error('Enter a valid email address.');
    }
    if (!name || name.length > 100) {
      throw new Error('Display name is required and must be 100 characters or fewer.');
    }
    if (typeof password !== 'string' || password.length < 12 || password.length > 256) {
      throw new Error('Password must be between 12 and 256 characters.');
    }
    if (!['admin', 'agent'].includes(role)) {
      throw new Error('Role must be admin or agent.');
    }

    const { hash, salt } = await this.hashPassword(password);
    const result = db.prepare(`
      INSERT INTO users (email, display_name, password_hash, password_salt, role)
      VALUES (?, ?, ?, ?, ?)
    `).run(normalizedEmail, name, hash, salt, role);
    return this.getPublicUser(Number(result.lastInsertRowid));
  }

  static getPublicUser(userId) {
    return db.prepare(`
      SELECT id, email, display_name AS displayName, role
      FROM users WHERE id = ? AND active = 1
    `).get(userId) || null;
  }

  static listUsers() {
    return db.prepare(`
      SELECT id, email, display_name AS displayName, role, active, created_at AS createdAt
      FROM users ORDER BY id
    `).all();
  }

  static async bootstrapAdmin() {
    const existingUsers = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
    if (existingUsers > 0) return;

    const email = process.env.BOOTSTRAP_ADMIN_EMAIL;
    const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
    if (!email || !password) {
      throw new Error('Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD before first startup.');
    }

    await this.createUser({
      email,
      displayName: 'Administrator',
      password,
      role: 'admin',
    });
  }

  static async login(email, password) {
    const user = db.prepare(`
      SELECT id, email, display_name AS displayName, role, password_hash, password_salt
      FROM users WHERE email = ? COLLATE NOCASE AND active = 1
    `).get(String(email || '').trim());
    if (!user || typeof password !== 'string' || !(await this.verifyPassword(user, password))) {
      return null;
    }

    const token = crypto.randomBytes(32).toString('base64url');
    const csrfToken = crypto.randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS).toISOString();
    db.prepare(`
      INSERT INTO sessions (token_hash, user_id, csrf_token, expires_at)
      VALUES (?, ?, ?, ?)
    `).run(hashToken(token), user.id, csrfToken, expiresAt);
    db.prepare('DELETE FROM sessions WHERE datetime(expires_at) <= CURRENT_TIMESTAMP').run();

    return {
      token,
      csrfToken,
      expiresAt,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
      },
    };
  }

  static getSession(token) {
    if (!token) return null;
    const session = db.prepare(`
      SELECT s.token_hash, s.csrf_token AS csrfToken, u.id, u.email,
             u.display_name AS displayName, u.role
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND u.active = 1
        AND datetime(s.expires_at) > CURRENT_TIMESTAMP
    `).get(hashToken(token));
    return session || null;
  }

  static deleteSession(token) {
    if (!token) return;
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
  }

  static revokeUserSessions(userId) {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
  }

  static async changePassword(userId, currentPassword, newPassword) {
    const user = db.prepare(`
      SELECT id, password_hash, password_salt FROM users
      WHERE id = ? AND active = 1
    `).get(userId);
    if (!user || !(await this.verifyPassword(user, currentPassword))) {
      return false;
    }
    if (typeof newPassword !== 'string' || newPassword.length < 12 || newPassword.length > 256) {
      throw new Error('New password must be between 12 and 256 characters.');
    }
    const { hash, salt } = await this.hashPassword(newPassword);
    db.prepare(`
      UPDATE users SET password_hash = ?, password_salt = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(hash, salt, userId);
    this.revokeUserSessions(userId);
    return true;
  }
}

module.exports = { AuthService, safeEqual };
