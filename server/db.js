import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

let pool = null;
let pglite = null;
let driver = 'none';

/** Numeric helpers — Postgres returns bigint/count as strings. */
export const num = (value) => (value === null || value === undefined ? 0 : Number(value));

export function dbDriver() {
  return driver;
}

function postgresSsl(url) {
  if (/sslmode=(require|verify-ca|verify-full)/i.test(url)) return { rejectUnauthorized: false };
  if (/supabase\.(co|com|net)/i.test(url)) return { rejectUnauthorized: false };
  if (/^(postgres(ql)?:\/\/)[^@]*@(localhost|127\.0\.0\.1)/i.test(url)) return undefined;
  return config.isProd ? { rejectUnauthorized: false } : undefined;
}

export async function initDb() {
  if (driver !== 'none') return driver;

  if (config.dbUrl) {
    const { default: pg } = await import('pg');
    pool = new pg.Pool({
      connectionString: config.dbUrl,
      ssl: postgresSsl(config.dbUrl),
      max: 5,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 15000,
    });
    await pool.query('SELECT 1');
    driver = 'postgres';
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    if (process.env.PGLITE_MEMORY === '1') {
      pglite = new PGlite();
    } else {
      const dataDir = path.join(config.dataDir, 'pgdata');
      fs.mkdirSync(dataDir, { recursive: true });
      pglite = new PGlite(dataDir);
    }
    await pglite.waitReady;
    driver = 'pglite';
  }

  await migrate();
  return driver;
}

export async function migrate() {
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  await exec(
    'CREATE TABLE IF NOT EXISTS schema_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
  );
  const applied = new Set(
    (await query('SELECT id FROM schema_migrations')).rows.map((row) => row.id),
  );

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    await exec(sql);
    await query('INSERT INTO schema_migrations (id) VALUES ($1) ON CONFLICT (id) DO NOTHING', [file]);
  }
  return files.length;
}

/** Multi-statement execution (no parameters). */
export async function exec(sql) {
  if (driver === 'postgres') return pool.query(sql);
  return pglite.exec(sql);
}

export async function query(text, params = []) {
  if (driver === 'postgres') return pool.query(text, params);
  if (!pglite) throw new Error('Database is not initialised');
  return pglite.query(text, params);
}

export async function rows(text, params = []) {
  const result = await query(text, params);
  return result.rows;
}

export async function one(text, params = []) {
  const result = await query(text, params);
  return result.rows[0] ?? null;
}

export async function scalar(text, params = []) {
  const row = await one(text, params);
  if (!row) return null;
  return row[Object.keys(row)[0]];
}

/** Run a function inside a transaction. */
export async function tx(fn) {
  if (driver === 'postgres') {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn({ query: (t, p) => client.query(t, p) });
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        /* ignore rollback failure */
      }
      throw error;
    } finally {
      client.release();
    }
  }
  return pglite.transaction(async (t) => fn({ query: (sql, params) => t.query(sql, params) }));
}

export async function closeDb() {
  if (pool) {
    await pool.end();
    pool = null;
  }
  if (pglite) {
    await pglite.close();
    pglite = null;
  }
  driver = 'none';
}
