import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openRedisStore, redisConfigFromEnv } from './lead-store-redis.js';
import { openStore } from './lead-store-factory.js';
import { createNotifier } from './notifier.js';
import { BACKOFF_MS, MAX_ATTEMPTS } from './lead-store.js';
import { sendDemoRequest, setRuntimeForTests, validate } from './send-demo-request.js';
import leadsRetry from '../api/leads-retry.js';
import apiHealth from '../api/health.js';

// Servidor Upstash simulado (API REST: comando, /pipeline y /multi-exec). Solo para pruebas locales.
function fakeUpstash() {
  const kv = new Map(); const sets = new Map(); let fail = false;
  const run = ([cmd, ...a]) => {
    switch (cmd) {
      case 'SET': { const nx = a.includes('NX'); if (nx && kv.has(a[0])) return null; kv.set(a[0], a[1]); return 'OK'; }
      case 'GET': return kv.get(a[0]) ?? null;
      case 'MGET': return a.map((k) => kv.get(k) ?? null);
      case 'DEL': return kv.delete(a[0]) ? 1 : 0;
      case 'SADD': { const s = sets.get(a[0]) ?? new Set(); s.add(a[1]); sets.set(a[0], s); return 1; }
      case 'SREM': { sets.get(a[0])?.delete(a[1]); return 1; }
      case 'SMEMBERS': return [...(sets.get(a[0]) ?? [])];
      case 'INCR': { const n = Number(kv.get(a[0]) ?? 0) + 1; kv.set(a[0], String(n)); return n; }
      case 'EXPIRE': return 1;
      default: throw new Error(`comando no soportado ${cmd}`);
    }
  };
  const server = createServer((req, res) => {
    let body = ''; req.on('data', (d) => { body += d; });
    req.on('end', () => {
      if (fail || req.headers.authorization !== 'Bearer token-ficticio') { res.writeHead(fail ? 500 : 401).end('{}'); return; }
      const data = JSON.parse(body);
      const out = req.url === '/' ? { result: run(data) } : data.map((c) => ({ result: run(c) }));
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(out));
    });
  });
  return { server, kv, setFail: (v) => { fail = v; } };
}

const pilot = { name: 'Rosa Ficticia', whatsapp: '+591 70000005', industry: 'Farmacia', consent: true };
const fake = fakeUpstash();
await new Promise((r) => fake.server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${fake.server.address().port}`;
test.after(() => fake.server.close());
const store = () => openRedisStore({ url, token: 'token-ficticio' });
const req = (body, ip) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, socket: { remoteAddress: ip }, body });

test('Redis: guarda, evita duplicados y respeta backoff, límite de intentos y recuperación', async () => {
  fake.kv.clear();
  const s = store();
  const a = await s.insertLead(validate(pilot));
  const b = await s.insertLead(validate({ ...pilot, name: ' rosa ficticia ' }));
  assert.equal(b.id, a.id); assert.equal(b.duplicate, true);
  assert.equal((await s.stats()).total, 1);
  assert.equal((await s.getLead(a.id)).consent_at !== null, true);

  let delivered = 0;
  const failing = createNotifier({ store: s, log: () => {}, send: async () => ({ ok: false, code: 'resend_http_500' }) });
  await failing.attempt(a.id);
  assert.equal((await s.getLead(a.id)).notify_status, 'failed');
  assert.equal((await s.dueNotifications(Date.now())).length, 0); // aún en espera (backoff)
  const ok = createNotifier({ store: openRedisStore({ url, token: 'token-ficticio' }), log: () => {}, send: async () => { delivered += 1; return { ok: true }; } }); // «otra instancia»
  await ok.tick(Date.now() + BACKOFF_MS[0] + 1000);
  assert.equal(delivered, 1);
  assert.equal((await s.getLead(a.id)).notify_status, 'sent');

  const c = await s.insertLead(validate({ ...pilot, name: 'Otra' }));
  let now = Date.now();
  for (let i = 0; i < MAX_ATTEMPTS; i += 1) { now += 30 * 86_400_000; await failing.tick(now); }
  assert.equal((await s.getLead(c.id)).notify_status, 'dead');
  assert.equal(await s.requeue(c.id), 1);
});

test('Redis: administración (supresión, purga, copia) y límite compartido por IP', async () => {
  fake.kv.clear();
  const s = store();
  const old = await s.insertLead(validate({ ...pilot, name: 'Vieja' }), new Date('2026-01-01T00:00:00Z'));
  await s.insertLead(validate({ ...pilot, name: 'Nueva', whatsapp: '+591 71111111' }));
  assert.equal(await s.countOlderThan('2026-06-01T00:00:00Z'), 1);
  const dir = mkdtempSync(join(tmpdir(), 'yupi-r-'));
  const file = await s.backupTo(join(dir, 'copia.json'));
  assert.equal(JSON.parse(readFileSync(file, 'utf8')).length, 2);
  rmSync(dir, { recursive: true, force: true });
  assert.equal(await s.purgeOlderThan('2026-06-01T00:00:00Z'), 1);
  assert.equal(await s.getLead(old.id), null);
  assert.equal(await s.deleteByDigits('59171111111'), 1);
  assert.equal((await s.stats()).total, 0);
  const results = []; for (let i = 0; i < 4; i += 1) results.push(await s.rateLimit('203.0.113.9'));
  assert.deepEqual(results, [true, true, true, false]);
  assert.equal(await s.checkWritable(), true);
});

test('Vercel: el formulario solo confirma recepción con la base compartida; sin ella responde 503', async () => {
  fake.kv.clear();
  const s = store();
  setRuntimeForTests({ store: s, notifier: createNotifier({ store: s, log: () => {}, send: async () => ({ ok: true }) }) });
  const res = await sendDemoRequest(req(pilot, '198.51.100.1'));
  assert.equal(res.status, 200); assert.equal(res.body.received, true); assert.equal(res.body.notification, 'sent');
  assert.equal((await s.stats()).sent, 1);
  for (let i = 0; i < 2; i += 1) await sendDemoRequest(req({ ...pilot, name: `P${i}` }, '198.51.100.1'));
  assert.equal((await sendDemoRequest(req({ ...pilot, name: 'P9' }, '198.51.100.1'))).status, 429); // límite en la base compartida

  fake.setFail(true);
  const originalError = console.error; console.error = () => {};
  try {
    const down = await sendDemoRequest(req({ ...pilot, name: 'Sin Base' }, '198.51.100.2'));
    assert.equal(down.status, 503); assert.equal(down.body.received, undefined);
  } finally { console.error = originalError; fake.setFail(false); }
});

test('Selección de almacén: en Vercel siempre Redis (nunca SQLite ni /tmp) y sin credenciales falla', () => {
  const saved = { ...process.env };
  try {
    process.env.VERCEL = '1';
    delete process.env.KV_REST_API_URL; delete process.env.KV_REST_API_TOKEN; delete process.env.UPSTASH_REDIS_REST_URL; delete process.env.UPSTASH_REDIS_REST_TOKEN; delete process.env.LEADS_STORE;
    assert.throws(() => openStore(), /base compartida/);
    process.env.LEADS_STORE = 'sqlite';
    assert.throws(() => openStore(tmpdir()), /no es durable en Vercel/);
    delete process.env.LEADS_STORE;
    process.env.KV_REST_API_URL = 'https://example.upstash.io'; process.env.KV_REST_API_TOKEN = 'x';
    assert.match(openStore().file, /^redis:example\.upstash\.io$/);
    assert.deepEqual(redisConfigFromEnv({ UPSTASH_REDIS_REST_URL: 'https://a.io/', UPSTASH_REDIS_REST_TOKEN: 't' }), { url: 'https://a.io', token: 't' });
  } finally { process.env = saved; }
});

function fakeRes() { return { statusCode: 0, headers: {}, body: '', setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } }; }

test('Cron y health de Vercel: protegidos por CRON_SECRET y sin exponer datos', async () => {
  const saved = { ...process.env };
  try {
    process.env.VERCEL = '1'; process.env.KV_REST_API_URL = url; process.env.KV_REST_API_TOKEN = 'token-ficticio';
    delete process.env.CRON_SECRET;
    let r = fakeRes(); await leadsRetry({ headers: {} }, r); assert.equal(r.statusCode, 503);
    process.env.CRON_SECRET = 'secreto-ficticio';
    r = fakeRes(); await leadsRetry({ headers: { authorization: 'Bearer otro' } }, r); assert.equal(r.statusCode, 401);
    fake.kv.clear();
    r = fakeRes(); await leadsRetry({ headers: { authorization: 'Bearer secreto-ficticio' } }, r); assert.equal(r.statusCode, 200);
    r = fakeRes(); await apiHealth({}, r); assert.equal(r.statusCode, 200); assert.deepEqual(JSON.parse(r.body), { status: 'ok', storage: 'ok' });
    process.env.KV_REST_API_TOKEN = 'mal';
    r = fakeRes(); await apiHealth({}, r); assert.equal(r.statusCode, 503);
  } finally { process.env = saved; }
});
