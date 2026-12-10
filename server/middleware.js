import { query, one } from './db.js';
import { config } from './config.js';
import { randomToken } from './security.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export class HttpError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export const asyncH = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/* ── Security headers + CSP ─────────────────────────────────────────── */
export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  if (config.cookieSecure) {
    res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  }
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    "script-src 'self'",
    "connect-src 'self'",
    "form-action 'self'",
  ].join('; ');
  res.setHeader('Content-Security-Policy', csp);
  next();
}

/* ── Session handling ───────────────────────────────────────────────── */
export async function loadSession(req, res, next) {
  try {
    const raw = req.cookies?.[config.sessionCookie];
    if (!raw) return next();
    const row = await one(
      `SELECT s.id, s.user_id, s.csrf_token, s.expires_at,
              u.email, u.full_name, u.role, u.status, u.email_verified,
              p.display_name, p.avatar_color, p.skill_level, p.language AS profile_language,
              st.language, st.theme, st.ai_style, st.memory_enabled, st.save_history, st.notifications
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         LEFT JOIN profiles p ON p.user_id = u.id
         LEFT JOIN user_settings st ON st.user_id = u.id
        WHERE s.id = $1 AND s.revoked_at IS NULL AND s.expires_at > now()`,
      [raw],
    );
    if (!row || row.status !== 'active') {
      clearSessionCookie(res);
      return next();
    }
    req.session = { id: row.id, csrfToken: row.csrf_token };
    req.user = {
      id: row.user_id,
      email: row.email,
      fullName: row.full_name,
      role: row.role,
      status: row.status,
      emailVerified: row.email_verified,
      displayName: row.display_name || row.full_name || row.email.split('@')[0],
      avatarColor: row.avatar_color || '#22e08a',
      skillLevel: row.skill_level || 'beginner',
      language: row.language || row.profile_language || 'both',
      theme: row.theme || 'dark',
      aiStyle: row.ai_style || 'balanced',
      memoryEnabled: row.memory_enabled !== false,
      saveHistory: row.save_history !== false,
      notifications: row.notifications !== false,
    };
    next();
  } catch (error) {
    next(error);
  }
}

export function setSessionCookie(res, sessionId) {
  res.cookie(config.sessionCookie, sessionId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    path: '/',
    maxAge: config.sessionTtlDays * 24 * 60 * 60 * 1000,
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(config.sessionCookie, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    path: '/',
  });
}

export async function createSession(req, res, userId) {
  const id = randomToken(32);
  const csrfToken = randomToken(24);
  const expires = new Date(Date.now() + config.sessionTtlDays * 24 * 60 * 60 * 1000);
  await query(
    `INSERT INTO sessions (id, user_id, csrf_token, user_agent, ip, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      id,
      userId,
      csrfToken,
      String(req.headers['user-agent'] || '').slice(0, 250),
      String(req.ip || '').slice(0, 60),
      expires,
    ],
  );
  setSessionCookie(res, id);
  return csrfToken;
}

export async function revokeSession(sessionId) {
  if (!sessionId) return;
  await query('UPDATE sessions SET revoked_at = now() WHERE id = $1', [sessionId]);
}

/* ── Authorization ──────────────────────────────────────────────────── */
export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'auth_required', message: 'Please sign in to continue.' });
  }
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'auth_required', message: 'Please sign in to continue.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'forbidden',
        message: 'Your role does not permit this action.',
      });
    }
    next();
  };
}

export const isStaff = (role) => ['moderator', 'admin', 'owner'].includes(role);
export const isAdmin = (role) => ['admin', 'owner'].includes(role);

/** CSRF: double-submit token bound to the server-side session. */
export function csrfProtection(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  if (!req.session) {
    // Pre-auth endpoints validate same-origin instead (see originGuard).
    return next();
  }
  const provided = req.get('x-csrf-token') || '';
  if (!provided || provided !== req.session.csrfToken) {
    return res.status(403).json({ error: 'csrf_failed', message: 'Security token expired. Reload the page.' });
  }
  next();
}

/** Reject cross-site state changes for unauthenticated flows (login/signup/reset). */
export function originGuard(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  const origin = req.get('origin');
  if (!origin) return next(); // same-origin fetch from older browsers / curl
  const host = req.get('host');
  try {
    const originHost = new URL(origin).host;
    if (originHost !== host) {
      return res.status(403).json({ error: 'bad_origin', message: 'Cross-origin request rejected.' });
    }
  } catch {
    return res.status(403).json({ error: 'bad_origin', message: 'Invalid origin.' });
  }
  next();
}

/* ── Rate limiting (in-memory token window) ─────────────────────────── */
const buckets = new Map();

export function rateLimit({ windowMs = 60000, max = 60, key, message } = {}) {
  return (req, res, next) => {
    const bucketKey = `${key || req.baseUrl + req.path}:${req.user?.id || req.ip}`;
    const now = Date.now();
    const entry = buckets.get(bucketKey);
    if (!entry || now > entry.reset) {
      buckets.set(bucketKey, { count: 1, reset: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > max) {
      const retryAfter = Math.ceil((entry.reset - now) / 1000);
      res.setHeader('Retry-After', String(retryAfter));
      return res.status(429).json({
        error: 'rate_limited',
        message: message || 'Too many requests. Please slow down and try again shortly.',
        retryAfter,
      });
    }
    next();
  };
}

/** Clear rate-limit state (used by tests). */
export function resetRateLimits() {
  buckets.clear();
}

/* ── Audit log ──────────────────────────────────────────────────────── */
export async function audit(req, action, { targetType = '', targetId = '', detail = {} } = {}) {
  try {
    await query(
      `INSERT INTO audit_logs (actor_id, actor_email, actor_role, action, target_type, target_id, detail, ip)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        req.user?.id ?? null,
        req.user?.email ?? '',
        req.user?.role ?? '',
        action,
        targetType,
        String(targetId ?? ''),
        JSON.stringify(detail ?? {}),
        String(req.ip || '').slice(0, 60),
      ],
    );
  } catch (error) {
    console.error('[audit] failed', error.message);
  }
}

/* ── Error handling ─────────────────────────────────────────────────── */
export function notFound(req, res) {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'not_found', message: 'Endpoint not found.' });
  }
  res.status(404);
  return res.sendFile(new URL('../dist/index.html', import.meta.url).pathname, (error) => {
    if (error) res.json({ error: 'not_found' });
  });
}

export function errorHandler(error, req, res, _next) {
  const status = error instanceof HttpError ? error.status : 500;
  const code = error instanceof HttpError ? error.code : 'internal_error';
  if (status >= 500) {
    console.error(`[api] ${req.method} ${req.originalUrl}`, error);
  }
  if (res.headersSent) return res.end();
  res.status(status).json({
    error: code,
    message:
      status >= 500
        ? 'Something went wrong on our side. Please try again.'
        : error.message || 'Request could not be completed.',
    ...(error instanceof HttpError ? error.extra : {}),
  });
}
