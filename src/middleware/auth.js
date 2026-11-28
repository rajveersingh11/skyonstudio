const { AuthService, safeEqual } = require('../services/AuthService');
const env = require('../config/env');

const COOKIE_NAME = 'skyon_session';
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function getCookie(req, name) {
  const cookies = String(req.headers.cookie || '').split(';');
  for (const cookie of cookies) {
    const separator = cookie.indexOf('=');
    if (separator < 0) continue;
    if (cookie.slice(0, separator).trim() === name) {
      return cookie.slice(separator + 1).trim();
    }
  }
  return null;
}

function cookieOptions(maxAgeSeconds = 12 * 60 * 60) {
  return [
    `${COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${maxAgeSeconds}`,
    ...(process.env.NODE_ENV === 'production' ? ['Secure'] : []),
  ].join('; ');
}

function setSessionCookie(res, token) {
  res.setHeader('Set-Cookie', cookieOptions().replace(`${COOKIE_NAME}=`, `${COOKIE_NAME}=${encodeURIComponent(token)}`));
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', cookieOptions(0));
}

function requireAuth(req, res, next) {
  const token = getCookie(req, COOKIE_NAME);
  const session = AuthService.getSession(token);
  if (!session) {
    clearSessionCookie(res);
    return res.status(401).json({ success: false, error: 'Authentication required.' });
  }
  req.auth = {
    user: {
      id: session.id,
      email: session.email,
      displayName: session.displayName,
      role: session.role,
    },
    csrfToken: session.csrfToken,
    token,
  };

  if (MUTATING_METHODS.has(req.method) &&
      !safeEqual(req.get('x-csrf-token'), session.csrfToken)) {
    return res.status(403).json({ success: false, error: 'Invalid CSRF token.' });
  }
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.auth || !roles.includes(req.auth.user.role)) {
      return res.status(403).json({ success: false, error: 'You do not have permission to perform this action.' });
    }
    next();
  };
}

function requireSameOrigin(req, res, next) {
  const origin = req.get('origin');
  if (!origin) {
    return res.status(403).json({ success: false, error: 'Cross-origin request rejected.' });
  }

  const normalizedOrigin = origin.replace(/\/$/, '');
  const requestOrigin = `${req.protocol}://${req.get('host')}`.replace(/\/$/, '');
  const configuredOrigin = env.APP_ORIGIN ? env.APP_ORIGIN.replace(/\/$/, '') : null;

  const allowedOrigins = new Set([requestOrigin, configuredOrigin].filter(Boolean));

  // In non-production environments, also allow local Vite dev server and loopback addresses
  if (process.env.NODE_ENV !== 'production') {
    allowedOrigins.add('http://localhost:5173');
    allowedOrigins.add('http://127.0.0.1:5173');
    allowedOrigins.add('http://localhost:3000');
    allowedOrigins.add('http://127.0.0.1:3000');
  }

  if (!allowedOrigins.has(normalizedOrigin)) {
    return res.status(403).json({ success: false, error: 'Cross-origin request rejected.' });
  }
  next();
}

module.exports = {
  COOKIE_NAME,
  clearSessionCookie,
  getCookie,
  requireAuth,
  requireRole,
  requireSameOrigin,
  setSessionCookie,
};
