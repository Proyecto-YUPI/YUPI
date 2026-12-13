import { createHash, randomUUID } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Persistencia durable de solicitudes comerciales (SQLite, un solo archivo en un volumen).
// Todas las consultas usan sentencias preparadas con parámetros: nunca se concatenan datos del usuario en SQL.

export const MAX_ATTEMPTS = 6;
// Espera antes del reintento n (ms): 1 min, 5 min, 15 min, 1 h, 6 h; el sexto fallo deja la solicitud en «dead».
export const BACKOFF_MS = [60_000, 300_000, 900_000, 3_600_000, 21_600_000];
export const NOT_CONFIGURED_RETRY_MS = 300_000;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  fingerprint TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('pilot', 'legacy')),
  name TEXT NOT NULL,
  business TEXT NOT NULL DEFAULT '',
  whatsapp TEXT NOT NULL DEFAULT '',
  whatsapp_digits TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  locale TEXT NOT NULL DEFAULT 'es',
  consent_at TEXT,
  notify_status TEXT NOT NULL DEFAULT 'pending' CHECK (notify_status IN ('pending', 'sent', 'failed', 'dead')),
  notify_attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  notified_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_leads_notify ON leads (notify_status, next_attempt_at);
CREATE INDEX IF NOT EXISTS idx_leads_created ON leads (created_at);
`;

/** Huella del contenido: el mismo envío repetido (doble clic, reintento del comerciante) no crea otra fila. */
export function fingerprintOf(values) {
  const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  const canonical = JSON.stringify([
    values.mode, norm(values.name), norm(values.business), values.whatsappDigits ?? '', norm(values.city),
    norm(values.industry), norm(values.email), norm(values.message),
  ]);
  return createHash('sha256').update(canonical).digest('hex');
}

/** Códigos de error acotados: nunca se guarda texto libre de proveedores (podría incluir datos). */
export function sanitizeError(code) {
  return /^[a-z0-9_]{1,40}$/.test(String(code)) ? String(code) : 'unknown_error';
}

export function openStore(dir = process.env.YUPI_DATA_DIR || './data', { fileName = 'leads.sqlite' } = {}) {
  if (process.env.VERCEL) throw new Error('SQLite no es durable en Vercel (sistema de archivos efímero): usa la base compartida (Redis).');
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite'); // carga diferida: en Vercel no se usa
  const base = resolve(dir);
  // El volumen debe estar fuera de public/ y de out/ para que nunca se sirva como estático.
  if (/[\\/](public|out)([\\/]|$)/.test(base)) throw new Error('YUPI_DATA_DIR no puede estar dentro de public/ ni out/.');
  if (!existsSync(base)) mkdirSync(base, { recursive: true, mode: 0o700 });
  const file = join(base, fileName);
  const db = new DatabaseSync(file);
  try { chmodSync(file, 0o600); } catch { /* en Windows no aplica */ }
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 5000; PRAGMA secure_delete = ON; PRAGMA trusted_schema = OFF;');
  db.exec(SCHEMA);

  const q = {
    insert: db.prepare(`INSERT INTO leads (id, fingerprint, created_at, mode, name, business, whatsapp, whatsapp_digits, city, industry, email, message, locale, consent_at, next_attempt_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0) ON CONFLICT(fingerprint) DO NOTHING`),
    byFingerprint: db.prepare('SELECT id, notify_status FROM leads WHERE fingerprint = ?'),
    get: db.prepare('SELECT * FROM leads WHERE id = ?'),
    due: db.prepare("SELECT * FROM leads WHERE notify_status IN ('pending', 'failed') AND next_attempt_at <= ? ORDER BY created_at LIMIT ?"),
    sent: db.prepare("UPDATE leads SET notify_status = 'sent', notified_at = ?, last_error = NULL WHERE id = ?"),
    fail: db.prepare('UPDATE leads SET notify_status = ?, notify_attempts = notify_attempts + 1, next_attempt_at = ?, last_error = ? WHERE id = ?'),
    defer: db.prepare("UPDATE leads SET next_attempt_at = ?, last_error = ? WHERE id = ? AND notify_status IN ('pending', 'failed')"),
    attempts: db.prepare('SELECT notify_attempts FROM leads WHERE id = ?'),
    counts: db.prepare('SELECT notify_status AS status, COUNT(*) AS n FROM leads GROUP BY notify_status'),
    del: db.prepare('DELETE FROM leads WHERE id = ?'),
    delDigits: db.prepare('DELETE FROM leads WHERE whatsapp_digits = ? AND whatsapp_digits <> ?'),
    purge: db.prepare('DELETE FROM leads WHERE created_at < ?'),
    purgeCount: db.prepare('SELECT COUNT(*) AS n FROM leads WHERE created_at < ?'),
    requeue: db.prepare("UPDATE leads SET notify_status = 'pending', notify_attempts = 0, next_attempt_at = 0, last_error = NULL WHERE id = ? AND notify_status IN ('failed', 'dead')"),
    requeueDead: db.prepare("UPDATE leads SET notify_status = 'pending', notify_attempts = 0, next_attempt_at = 0, last_error = NULL WHERE notify_status = 'dead'"),
  };

  const rowToValues = (r) => ({
    mode: r.mode, name: r.name, business: r.business, industry: r.industry, city: r.city, whatsapp: r.whatsapp,
    whatsappDigits: r.whatsapp_digits, email: r.email, message: r.message, locale: r.locale,
  });

  return {
    file,
    /** Inserta una solicitud validada. Devuelve { id, duplicate }. Lanza si la escritura durable falla. */
    insertLead(values, now = new Date()) {
      const fingerprint = fingerprintOf(values);
      const id = randomUUID();
      const iso = now.toISOString();
      const res = q.insert.run(id, fingerprint, iso, values.mode, values.name, values.business ?? '', values.whatsapp ?? '', values.whatsappDigits ?? '',
        values.city ?? '', values.industry, values.email ?? '', values.message ?? '', values.locale ?? 'es', values.mode === 'pilot' ? iso : null);
      if (res.changes === 1) return { id, duplicate: false };
      const existing = q.byFingerprint.get(fingerprint);
      return { id: existing.id, duplicate: true, status: existing.notify_status };
    },
    getLead: (id) => q.get.get(id),
    valuesOf: rowToValues,
    dueNotifications: (now = Date.now(), limit = 5) => q.due.all(now, limit),
    markSent: (id, now = new Date()) => q.sent.run(now.toISOString(), id),
    /** Registra un fallo: suma intento, programa el siguiente con backoff y marca «dead» al agotar los intentos. */
    markFailure(id, code, now = Date.now()) {
      const attempts = (q.attempts.get(id)?.notify_attempts ?? 0) + 1;
      const dead = attempts >= MAX_ATTEMPTS;
      q.fail.run(dead ? 'dead' : 'failed', dead ? 0 : now + BACKOFF_MS[attempts - 1], sanitizeError(code), id);
      return { attempts, dead };
    },
    /** Sin configuración de correo no se queman intentos: se reintenta más tarde. */
    markDeferred: (id, code, now = Date.now()) => q.defer.run(now + NOT_CONFIGURED_RETRY_MS, sanitizeError(code), id),
    stats() {
      const out = { pending: 0, failed: 0, dead: 0, sent: 0, total: 0 };
      for (const r of q.counts.all()) { out[r.status] = r.n; out.total += r.n; }
      return out;
    },
    /** Comprueba que se puede obtener el bloqueo de escritura (el volumen está montado y es escribible). */
    checkWritable() { db.exec('BEGIN IMMEDIATE'); db.exec('ROLLBACK'); return true; },
    list({ status, limit = 50 } = {}) {
      return status
        ? db.prepare('SELECT * FROM leads WHERE notify_status = ? ORDER BY created_at DESC LIMIT ?').all(status, limit)
        : db.prepare('SELECT * FROM leads ORDER BY created_at DESC LIMIT ?').all(limit);
    },
    all: () => db.prepare('SELECT * FROM leads ORDER BY created_at').all(),
    deleteLead: (id) => Number(q.del.run(id).changes),
    deleteByDigits: (digits) => Number(q.delDigits.run(digits, '').changes),
    countOlderThan: (iso) => q.purgeCount.get(iso).n,
    purgeOlderThan: (iso) => Number(q.purge.run(iso).changes),
    requeue: (id) => Number(q.requeue.run(id).changes),
    requeueDead: () => Number(q.requeueDead.run().changes),
    /** Copia consistente de la base (VACUUM INTO) para respaldo. El destino no debe existir. */
    backupTo(dest) {
      const target = resolve(dest);
      if (existsSync(target)) throw new Error('El archivo de destino ya existe.');
      db.prepare('VACUUM INTO ?').run(target);
      try { chmodSync(target, 0o600); } catch { /* Windows */ }
      return target;
    },
    close: () => db.close(),
  };
}
