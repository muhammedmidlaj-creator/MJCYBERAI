import { query, one } from './db.js';
import { config } from './config.js';
import { decryptSecret, encryptSecret, maskSecret } from './security.js';

/** All runtime settings with secret values decrypted server-side only. */
export async function loadSettings() {
  const rows = await query('SELECT key, value, is_secret FROM app_settings');
  const map = {};
  for (const row of rows.rows) {
    const raw = row.value;
    map[row.key] = row.is_secret ? decryptSecret(typeof raw === 'string' ? raw : raw?.value) : raw;
  }
  return map;
}

export async function getSetting(key, fallback = null) {
  const row = await one('SELECT value, is_secret FROM app_settings WHERE key = $1', [key]);
  if (!row) return fallback;
  return row.is_secret ? decryptSecret(row.value) : row.value;
}

export async function setSetting(key, value, { userId = null, isSecret = false } = {}) {
  const stored = isSecret ? encryptSecret(value) : value;
  await query(
    `INSERT INTO app_settings (key, value, is_secret, updated_by, updated_at)
     VALUES ($1, $2::jsonb, $3, $4, now())
     ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value, is_secret = EXCLUDED.is_secret,
           updated_by = EXCLUDED.updated_by, updated_at = now()`,
    [key, JSON.stringify(stored), isSecret, userId],
  );
}

export async function deleteSetting(key) {
  await query('DELETE FROM app_settings WHERE key = $1', [key]);
}

/**
 * Effective AI configuration: owner overrides (database) take precedence over
 * environment variables. The key itself never leaves the server.
 */
export async function aiConfig() {
  const settings = await loadSettings();
  const provider = String(settings.ai_provider || config.ai.provider || 'gemini').toLowerCase();
  const ownerKey = settings.ai_api_key || '';
  const envKey = provider === 'openai' ? config.ai.openaiKey : config.ai.geminiKey;
  const apiKey = ownerKey || envKey;
  const model =
    settings.ai_model ||
    (provider === 'openai' ? config.ai.openaiModel : config.ai.geminiModel);

  return {
    provider,
    model,
    apiKey,
    keySource: ownerKey ? 'owner' : envKey ? 'environment' : 'none',
    keyHint: maskSecret(apiKey),
    configured: Boolean(apiKey) && provider !== 'demo',
    demoForced: provider === 'demo',
    usageLimit: Number(settings.ai_usage_limit ?? config.limits.aiDailyMessages),
    languageSupport: settings.languages || ['en', 'ml'],
  };
}

export async function publicSystemStatus() {
  const ai = await aiConfig();
  const userCount = await one('SELECT count(*)::int AS count FROM users');
  return {
    version: config.version,
    brand: config.brand,
    database: {
      driver: config.dbUrl ? 'postgres' : 'embedded-postgres',
      persistent: Boolean(config.dbUrl),
    },
    ai: {
      provider: ai.provider,
      model: ai.model,
      mode: ai.configured ? 'live' : 'demo',
      keySource: ai.keySource,
      keyHint: ai.keyHint,
      configured: ai.configured,
      usageLimit: ai.usageLimit,
    },
    email: { configured: Boolean(config.email.resendKey) },
    security: {
      cookieSecure: config.cookieSecure,
      secretEphemeral: config.ephemeralSecret,
    },
    users: Number(userCount?.count || 0),
    setupRequired: Number(userCount?.count || 0) === 0,
  };
}
