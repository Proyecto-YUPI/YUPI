import { createHash, randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BACKOFF_MS, MAX_ATTEMPTS, NOT_CONFIGURED_RETRY_MS, fingerprintOf, sanitizeError } from './lead-store.js';

// Almacén durable para Vercel: Redis gestionado (Upstash, integración de Vercel Marketplace) vía su API REST.
// No añade dependencias (solo fetch) y expone la MISMA interfaz que el almacén SQLite, pero asíncrona.
// Estructura: yupi:lead:<id> = JSON de la solicitud · yupi:fp:<huella> = id (SET NX anti-duplicados) · yupi:leads = conjunto de ids.
// Pensado para el volumen de un formulario comercial (cientos o pocos miles de solicitudes).

const PREFIX = 'yupi:';
const TIMEOUT_MS = 5000;

export function redisConfigFromEnv(env = process.env) {
  const url = (env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN || '';
  return url && token ? { url, token } : null;
}

export function openRedisStore({ url, token, fetchImpl = globalThis.fetch } = redisConfigFromEnv() ?? {}) {
  if (!url || !token) throw new Error('Falta la base compartida: define KV_REST_API_URL y KV_REST_API_TOKEN (Upstash Redis).');

  async function call(path, body) {
    let response;
    try {
      response = await fetchImpl(`${url}${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new Error('redis_unreachable');
    }
    if (!response.ok) throw new Error(`redis_http_${response.status}`); // nunca se incluye el cuerpo ni el token
    return response.json();
  }
  const cmd = async (...args) => {
    const out = await call('', args);
    if (out.error) throw new Error('redis_command_error');
    return out.result;
  };
  const multi = async (commands) => {
    const out = await call('/multi-exec', commands);
    if (!Array.isArray(out) || out.some((r) => r.error)) throw new Error('redis_transaction_error');
    return out.map((r) => r.result);
  };
  const pipeline = async (commands) => {
    const out = await call('/pipeline', commands);
    if (!Array.isArray(out) || out.some((r) => r.error)) throw new Error('redis_pipeline_error');
    return out.map((r) => r.result);
  };

  const leadKey = (id) => `${PREFIX}lead:${id}`;
  const parse = (text) => (text ? JSON.parse(text) : null);

  async function getLead(id) {
    return parse(await cmd('GET', leadKey(id)));
  }
  async function save(row) {
    await cmd('SET', leadKey(row.id), JSON.stringify(row));
    return row;
  }
  async function all() {
    const ids = await cmd('SMEMBERS', `${PREFIX}leads`);
    if (!ids.length) return [];
    const rows = (await cmd('MGET', ...ids.map(leadKey))).map(parse).filter(Boolean);
    return rows.sort((a, b) => a.created_at.localeCompare(b.created_at));
  }

  return {
    file: `redis:${new URL(url).host}`,
    async insertLead(values, now = new Date()) {
      const fingerprint = fingerprintOf(values);
      const fpKey = `${PREFIX}fp:${fingerprint}`;
      const id = randomUUID();
      const iso = now.toISOString();
      const claimed = await cmd('SET', fpKey, id, 'NX');
      if (claimed !== 'OK') {
        const existingId = await cmd('GET', fpKey);
        const existing = existingId ? await getLead(existingId) : null;
        if (existing) return { id: existing.id, duplicate: true, status: existing.notify_status };
        // La huella existe pero la solicitud no (escritura interrumpida): se reemplaza la huella y se guarda de nuevo.
        await cmd('SET', fpKey, id);
      }
      const row = {
        id, fingerprint, created_at: iso, mode: values.mode, name: values.name, business: values.business ?? '', whatsapp: values.whatsapp ?? '',
        whatsapp_digits: values.whatsappDigits ?? '', city: values.city ?? '', industry: values.industry, email: values.email ?? '',
        message: values.message ?? '', locale: values.locale ?? 'es', consent_at: values.mode === 'pilot' ? iso : null,
        notify_status: 'pending', notify_attempts: 0, next_attempt_at: 0, last_error: null, notified_at: null,
      };
      try {
        await multi([['SET', leadKey(id), JSON.stringify(row)], ['SADD', `${PREFIX}leads`, id]]);
      } catch (error) {
        await cmd('DEL', fpKey).catch(() => {}); // sin solicitud guardada no debe quedar la huella
        throw error;
      }
      return { id, duplicate: false };
    },
    getLead,
    valuesOf: (r) => ({
      mode: r.mode, name: r.name, business: r.business, industry: r.industry, city: r.city, whatsapp: r.whatsapp,
      whatsappDigits: r.whatsapp_digits, email: r.email, message: r.message, locale: r.locale,
    }),
    async dueNotifications(now = Date.now(), limit = 5) {
      return (await all()).filter((r) => (r.notify_status === 'pending' || r.notify_status === 'failed') && r.next_attempt_at <= now).slice(0, limit);
    },
    async markSent(id, now = new Date()) {
      const row = await getLead(id);
      if (row) await save({ ...row, notify_status: 'sent', notified_at: now.toISOString(), last_error: null });
    },
    async markFailure(id, code, now = Date.now()) {
      const row = await getLead(id);
      const attempts = (row?.notify_attempts ?? 0) + 1;
      const dead = attempts >= MAX_ATTEMPTS;
      if (row) await save({ ...row, notify_status: dead ? 'dead' : 'failed', notify_attempts: attempts, next_attempt_at: dead ? 0 : now + BACKOFF_MS[attempts - 1], last_error: sanitizeError(code) });
      return { attempts, dead };
    },
    async markDeferred(id, code, now = Date.now()) {
      const row = await getLead(id);
      if (row && (row.notify_status === 'pending' || row.notify_status === 'failed')) await save({ ...row, next_attempt_at: now + NOT_CONFIGURED_RETRY_MS, last_error: sanitizeError(code) });
    },
    async stats() {
      const out = { pending: 0, failed: 0, dead: 0, sent: 0, total: 0 };
      for (const r of await all()) { out[r.notify_status] += 1; out.total += 1; }
      return out;
    },
    async checkWritable() {
      if ((await cmd('SET', `${PREFIX}health`, String(Date.now()), 'EX', 60)) !== 'OK') throw new Error('redis_not_writable');
      return true;
    },
    /** Límite compartido entre instancias: por IP (3 cada 10 min) y global por hora. */
    async rateLimit(ip, { perIp = 3, windowSec = 600, global = Number(process.env.LEADS_GLOBAL_MAX_PER_HOUR || 120) } = {}) {
      const bucket = Math.floor(Date.now() / (windowSec * 1000));
      const ipKey = `${PREFIX}rl:${createHash('sha256').update(String(ip)).digest('hex').slice(0, 24)}:${bucket}`; // la IP no se guarda en claro
      const hourKey = `${PREFIX}rl:global:${Math.floor(Date.now() / 3_600_000)}`;
      const [ipCount, , globalCount] = await pipeline([['INCR', ipKey], ['EXPIRE', ipKey, windowSec], ['INCR', hourKey], ['EXPIRE', hourKey, 3600]]);
      return ipCount <= perIp && globalCount <= global;
    },
    async list({ status, limit = 50 } = {}) {
      return (await all()).reverse().filter((r) => !status || r.notify_status === status).slice(0, limit);
    },
    all,
    async deleteLead(id) {
      const row = await getLead(id);
      if (!row) return 0;
      await multi([['DEL', leadKey(id)], ['DEL', `${PREFIX}fp:${row.fingerprint}`], ['SREM', `${PREFIX}leads`, id]]);
      return 1;
    },
    async deleteByDigits(digits) {
      let n = 0;
      for (const r of await all()) if (digits && r.whatsapp_digits === digits) n += await this.deleteLead(r.id);
      return n;
    },
    async countOlderThan(iso) { return (await all()).filter((r) => r.created_at < iso).length; },
    async purgeOlderThan(iso) {
      let n = 0;
      for (const r of await all()) if (r.created_at < iso) n += await this.deleteLead(r.id);
      return n;
    },
    async requeue(id) {
      const row = await getLead(id);
      if (!row || (row.notify_status !== 'failed' && row.notify_status !== 'dead')) return 0;
      await save({ ...row, notify_status: 'pending', notify_attempts: 0, next_attempt_at: 0, last_error: null });
      return 1;
    },
    async requeueDead() {
      let n = 0;
      for (const r of await all()) if (r.notify_status === 'dead') n += await this.requeue(r.id);
      return n;
    },
    /** Copia de seguridad como JSON (el destino no debe existir). Contiene datos personales: tratar como tal. */
    async backupTo(dest) {
      const target = resolve(dest);
      writeFileSync(target, JSON.stringify(await all(), null, 2), { mode: 0o600, flag: 'wx' });
      return target;
    },
    close() {},
  };
}
