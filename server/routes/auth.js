import express from 'express';
import { query, one, num } from '../db.js';
import { config } from '../config.js';
import {
  hashPassword,
  verifyPassword,
  randomToken,
  sha256,
  isValidEmail,
  passwordProblem,
} from '../security.js';
import {
  asyncH,
  HttpError,
  rateLimit,
  createSession,
  revokeSession,
  clearSessionCookie,
  requireAuth,
  audit,
  originGuard,
} from '../middleware.js';
import { sendEmail, verificationEmail, resetEmail, emailConfigured } from '../email.js';
import { publicSystemStatus } from '../settings.js';

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  key: 'auth',
  message: 'Too many authentication attempts. Please wait a few minutes.',
});

const publicUser = (row) => ({
  id: row.id,
  email: row.email,
  fullName: row.full_name,
  role: row.role,
  status: row.status,
  emailVerified: row.email_verified,
  displayName: row.display_name || row.full_name || row.email.split('@')[0],
  avatarColor: row.avatar_color || '#22e08a',
  skillLevel: row.skill_level || 'beginner',
  language: row.language || 'both',
  theme: row.theme || 'dark',
  aiStyle: row.ai_style || 'balanced',
  memoryEnabled: row.memory_enabled !== false,
  saveHistory: row.save_history !== false,
  notifications: row.notifications !== false,
});

async function loadUserWithProfile(userId) {
  return one(
    `SELECT u.*, p.display_name, p.avatar_color, p.skill_level, p.bio, p.learning_goal,
            st.language, st.theme, st.ai_style, st.memory_enabled, st.save_history, st.notifications
       FROM users u
       LEFT JOIN profiles p ON p.user_id = u.id
       LEFT JOIN user_settings st ON st.user_id = u.id
      WHERE u.id = $1`,
    [userId],
  );
}

/* ── Session info ───────────────────────────────────────────────────── */
router.get(
  '/me',
  asyncH(async (req, res) => {
    const status = await publicSystemStatus();
    if (!req.user) {
      return res.json({ user: null, csrfToken: null, setup: status });
    }
    const fresh = await loadUserWithProfile(req.user.id);
    if (!fresh) {
      clearSessionCookie(res);
      return res.json({ user: null, csrfToken: null, setup: status });
    }
    res.json({ user: publicUser(fresh), csrfToken: req.session.csrfToken, setup: status });
  }),
);

/* ── Sign up ────────────────────────────────────────────────────────── */
router.post(
  '/signup',
  originGuard,
  authLimiter,
  asyncH(async (req, res) => {
    const { email, password, fullName = '', language = 'both' } = req.body || {};
    if (!isValidEmail(email)) {
      throw new HttpError(400, 'invalid_email', 'Enter a valid email address.');
    }
    const problem = passwordProblem(password);
    if (problem) {
      throw new HttpError(
        400,
        'weak_password',
        'Password must be at least 10 characters and mix upper case, lower case, numbers or symbols.',
      );
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await one('SELECT id FROM users WHERE lower(email) = $1', [normalizedEmail]);
    if (existing) {
      throw new HttpError(409, 'email_taken', 'An account with this email already exists.');
    }

    const totalUsers = num((await one('SELECT count(*)::int AS c FROM users'))?.c);
    const ownerEmail = (process.env.OWNER_EMAIL || '').toLowerCase();
    const role = totalUsers === 0 || normalizedEmail === ownerEmail ? 'owner' : 'user';
    const verificationToken = randomToken(24);

    const created = await one(
      `INSERT INTO users (email, password_hash, full_name, role, verification_token)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [normalizedEmail, hashPassword(password), String(fullName).trim().slice(0, 120), role, sha256(verificationToken)],
    );

    await query(
      `INSERT INTO profiles (user_id, display_name, language) VALUES ($1, $2, $3)`,
      [created.id, String(fullName).trim().slice(0, 120) || normalizedEmail.split('@')[0], language],
    );
    await query('INSERT INTO user_settings (user_id, language) VALUES ($1, $2)', [
      created.id,
      ['en', 'ml', 'both'].includes(language) ? language : 'both',
    ]);

    const csrfToken = await createSession(req, res, created.id);
    const verifyUrl = `${req.protocol}://${req.get('host')}/verify-email?token=${verificationToken}`;
    const emailResult = await sendEmail({
      to: normalizedEmail,
      ...verificationEmail({ name: fullName, url: verifyUrl }),
    });

    await audit(req, 'auth.signup', {
      targetType: 'user',
      targetId: created.id,
      detail: { role, emailDelivery: emailResult.sent ? 'sent' : 'unavailable' },
    });

    const user = await loadUserWithProfile(created.id);
    res.status(201).json({
      user: publicUser(user),
      csrfToken,
      verification: {
        emailConfigured: emailConfigured(),
        sent: Boolean(emailResult.sent),
        // Without an email transport the link is returned once to the account
        // owner so verification is still possible (never to a third party).
        link: emailResult.sent ? undefined : verifyUrl,
      },
      message:
        role === 'owner'
          ? 'Welcome, owner. Your account has full administrative control.'
          : 'Account created successfully.',
    });
  }),
);

/* ── Sign in ────────────────────────────────────────────────────────── */
router.post(
  '/login',
  originGuard,
  authLimiter,
  asyncH(async (req, res) => {
    const { email, password } = req.body || {};
    if (!isValidEmail(email) || typeof password !== 'string') {
      throw new HttpError(400, 'invalid_credentials', 'Enter your email and password.');
    }
    const user = await one('SELECT * FROM users WHERE lower(email) = $1', [
      String(email).trim().toLowerCase(),
    ]);
    if (!user || !verifyPassword(password, user.password_hash)) {
      await audit(req, 'auth.login_failed', { detail: { email: String(email).slice(0, 120) } });
      throw new HttpError(401, 'invalid_credentials', 'Email or password is incorrect.');
    }
    if (user.status !== 'active') {
      throw new HttpError(403, 'account_suspended', 'This account is suspended. Contact an administrator.');
    }
    const csrfToken = await createSession(req, res, user.id);
    await query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id]);
    await audit(req, 'auth.login', { targetType: 'user', targetId: user.id });

    const full = await loadUserWithProfile(user.id);
    res.json({ user: publicUser(full), csrfToken, message: 'Signed in successfully.' });
  }),
);

/* ── Sign out ───────────────────────────────────────────────────────── */
router.post(
  '/logout',
  originGuard,
  asyncH(async (req, res) => {
    await revokeSession(req.session?.id);
    clearSessionCookie(res);
    await audit(req, 'auth.logout', { targetType: 'user', targetId: req.user?.id ?? '' });
    res.json({ ok: true });
  }),
);

router.post(
  '/logout-all',
  requireAuth,
  asyncH(async (req, res) => {
    await query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [
      req.user.id,
    ]);
    clearSessionCookie(res);
    await audit(req, 'auth.logout_all', { targetType: 'user', targetId: req.user.id });
    res.json({ ok: true });
  }),
);

/* ── Email verification ─────────────────────────────────────────────── */
router.post(
  '/verify-email',
  originGuard,
  rateLimit({ windowMs: 10 * 60 * 1000, max: 20, key: 'verify' }),
  asyncH(async (req, res) => {
    const token = String(req.body?.token || '');
    if (token.length < 16) throw new HttpError(400, 'invalid_token', 'Verification link is invalid.');
    const updated = await one(
      `UPDATE users SET email_verified = true, verification_token = NULL, updated_at = now()
        WHERE verification_token = $1 RETURNING id, email`,
      [sha256(token)],
    );
    if (!updated) throw new HttpError(400, 'invalid_token', 'This verification link has expired.');
    await audit(req, 'auth.email_verified', { targetType: 'user', targetId: updated.id });
    res.json({ ok: true, message: 'Email verified. Thank you!' });
  }),
);

router.post(
  '/resend-verification',
  requireAuth,
  rateLimit({ windowMs: 10 * 60 * 1000, max: 5, key: 'resend-verify' }),
  asyncH(async (req, res) => {
    if (req.user.emailVerified) return res.json({ ok: true, alreadyVerified: true });
    const token = randomToken(24);
    await query('UPDATE users SET verification_token = $1 WHERE id = $2', [
      sha256(token),
      req.user.id,
    ]);
    const url = `${req.protocol}://${req.get('host')}/verify-email?token=${token}`;
    const result = await sendEmail({
      to: req.user.email,
      ...verificationEmail({ name: req.user.displayName, url }),
    });
    res.json({ ok: true, sent: Boolean(result.sent), link: result.sent ? undefined : url });
  }),
);

/* ── Password reset ─────────────────────────────────────────────────── */
router.post(
  '/forgot-password',
  originGuard,
  rateLimit({ windowMs: 15 * 60 * 1000, max: 6, key: 'forgot' }),
  asyncH(async (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const generic = {
      ok: true,
      message:
        'If an account exists for that email, a password reset link has been prepared. Check your inbox.',
      emailConfigured: emailConfigured(),
    };
    if (!isValidEmail(email)) return res.json(generic);
    const user = await one('SELECT id, full_name, email FROM users WHERE lower(email) = $1', [email]);
    if (!user) return res.json(generic);

    const token = randomToken(24);
    await query(
      `UPDATE users SET reset_token = $1, reset_expires = now() + interval '1 hour' WHERE id = $2`,
      [sha256(token), user.id],
    );
    const url = `${req.protocol}://${req.get('host')}/reset-password?token=${token}`;
    const result = await sendEmail({
      to: user.email,
      ...resetEmail({ name: user.full_name, url }),
    });
    await audit(req, 'auth.password_reset_requested', {
      targetType: 'user',
      targetId: user.id,
      detail: { emailDelivery: result.sent ? 'sent' : 'unavailable' },
    });
    res.json({
      ...generic,
      // When no email transport is configured an administrator can issue the
      // link from the admin dashboard instead of it being returned here.
      adminAssistRequired: !result.sent,
    });
  }),
);

router.post(
  '/reset-password',
  originGuard,
  rateLimit({ windowMs: 15 * 60 * 1000, max: 10, key: 'reset' }),
  asyncH(async (req, res) => {
    const token = String(req.body?.token || '');
    const password = req.body?.password;
    if (token.length < 16) throw new HttpError(400, 'invalid_token', 'Reset link is invalid.');
    const problem = passwordProblem(password);
    if (problem) {
      throw new HttpError(
        400,
        'weak_password',
        'Password must be at least 10 characters and mix character types.',
      );
    }
    const user = await one(
      `UPDATE users SET password_hash = $1, reset_token = NULL, reset_expires = NULL, updated_at = now()
        WHERE reset_token = $2 AND reset_expires > now() RETURNING id`,
      [hashPassword(password), sha256(token)],
    );
    if (!user) throw new HttpError(400, 'invalid_token', 'This reset link is invalid or has expired.');
    await query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [
      user.id,
    ]);
    await audit(req, 'auth.password_reset', { targetType: 'user', targetId: user.id });
    res.json({ ok: true, message: 'Password updated. You can sign in now.' });
  }),
);

router.post(
  '/change-password',
  requireAuth,
  rateLimit({ windowMs: 15 * 60 * 1000, max: 8, key: 'change-password' }),
  asyncH(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    const user = await one('SELECT id, password_hash FROM users WHERE id = $1', [req.user.id]);
    if (!user || !verifyPassword(String(currentPassword || ''), user.password_hash)) {
      throw new HttpError(400, 'invalid_credentials', 'Current password is incorrect.');
    }
    const problem = passwordProblem(newPassword);
    if (problem) throw new HttpError(400, 'weak_password', 'Choose a stronger password.');
    await query('UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2', [
      hashPassword(newPassword),
      req.user.id,
    ]);
    await query(
      'UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND id <> $2 AND revoked_at IS NULL',
      [req.user.id, req.session.id],
    );
    await audit(req, 'auth.password_changed', { targetType: 'user', targetId: req.user.id });
    res.json({ ok: true, message: 'Password changed. Other sessions were signed out.' });
  }),
);

export default router;
