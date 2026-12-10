import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');

const bool = (value, fallback = false) => {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
};

const int = (value, fallback) => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const ephemeralSecret = crypto.randomBytes(32).toString('hex');

export const config = {
  env: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: int(process.env.PORT, 3000),
  rootDir: ROOT_DIR,
  distDir: path.join(ROOT_DIR, 'dist'),
  dataDir: process.env.DATA_DIR || path.join(ROOT_DIR, 'data'),

  // Used for signing/encrypting owner-managed secrets. Falls back to a per-boot
  // random value (sessions are then invalidated on restart) with a warning.
  appSecret: process.env.APP_SECRET || ephemeralSecret,
  ephemeralSecret: !process.env.APP_SECRET,
  cookieSecure: bool(process.env.COOKIE_SECURE, process.env.NODE_ENV === 'production'),
  sessionCookie: 'mj_session',
  sessionTtlDays: 14,

  dbUrl: process.env.DATABASE_URL || '',

  ai: {
    provider: (process.env.AI_PROVIDER || 'gemini').toLowerCase(),
    geminiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    openaiKey: process.env.OPENAI_API_KEY || '',
    openaiBaseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    requestTimeoutMs: int(process.env.AI_TIMEOUT_MS, 45000),
  },

  limits: {
    aiDailyMessages: int(process.env.AI_DAILY_MESSAGE_LIMIT, 80),
    maxUploadBytes: int(process.env.MAX_UPLOAD_BYTES, 4 * 1024 * 1024),
    maxCodeReviewBytes: 200 * 1024,
    contextMessages: 16,
    maxPromptChars: 12000,
  },

  email: {
    resendKey: process.env.RESEND_API_KEY || '',
    from: process.env.EMAIL_FROM || 'onboarding@resend.dev',
  },

  version: '1.0.0',
  brand: {
    name: 'MJ CYBER AI',
    tagline: 'Your Intelligent Cybersecurity Assistant',
    motto: 'LEARN • ANALYZE • SECURE • PRACTICE',
  },
};

export const aiEnvConfigured = () =>
  Boolean(config.ai.geminiKey || (config.ai.provider === 'openai' && config.ai.openaiKey));
