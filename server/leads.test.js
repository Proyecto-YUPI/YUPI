import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, fingerprintOf, MAX_ATTEMPTS, BACKOFF_MS, sanitizeError } from './lead-store.js';
import { createNotifier, sendNotification } from './notifier.js';
import { clientIp } from './client-ip.js';
import { checkRateLimit, sendDemoRequest, setRuntimeForTests, validate } from './send-demo-request.js';

const pilot = { name: 'Luis', whatsapp: '+591 7 000 0000', industry: 'Tienda / abarrotes', consent: true, business: 'Tienda Luz', city: 'El Alto' };
const dirs = [];
const freshDir = () => { const d = mkdtempSync(join(tmpdir(), 'yupi-leads-')); dirs.push(d); return d; };
test.after(() => { for (const d of dirs) { try { rmSync(d, { recursive: true, force: true }); } catch { /* Windows mantiene abierto el archivo SQLite hasta salir */ } } });

let ipCounter = 0;
const req = (body, ip = `10.1.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, socket: { remoteAddress: ip }, body });
const setup = (send) => {
  const dir = freshDir();
  const store = openStore(dir);
  const calls = [];
  const notifier = createNotifier({ store, log: () => {}, send: async (id, values) => { calls.push({ id, values }); return send(id, values); } });
  setRuntimeForTests({ store, notifier });
  return { dir, store, notifier, calls };
};

test('la solicitud queda guardada antes de avisar y la respuesta distingue recepción de entrega', async () => {
  const { store, calls } = setup(async () => ({ ok: true }));
  const res = await sendDemoRequest(req(pilot));
  assert.equal(res.status, 200);
  assert.equal(res.body.received, true);
  assert.equal(res.body.notification, 'sent');
  assert.equal(calls.length, 1);
  const row = store.getLead(res.body.id);
  assert.equal(row.notify_status, 'sent');
  assert.equal(row.name, 'Luis');
  assert.ok(row.created_at && row.consent_at);
});

test('si Resend falla la solicitud se conserva y se informa como recibida con aviso en cola', async () => {
  const { store } = setup(async () => ({ ok: false, code: 'resend_http_502' }));
  const res = await sendDemoRequest(req(pilot));
  assert.equal(res.status, 200);
  assert.equal(res.body.received, true);
  assert.equal(res.body.notification, 'queued');
  assert.equal(res.body.sent, false);
  const row = store.getLead(res.body.id);
  assert.equal(row.notify_status, 'failed');
  assert.equal(row.notify_attempts, 1);
  assert.equal(row.last_error, 'resend_http_502');
  assert.ok(row.next_attempt_at > Date.now());
});

test('sin configuración de correo se guarda, no se queman intentos y queda pendiente', async () => {
  const { store, notifier } = setup(async () => ({ ok: false, code: 'not_configured', deferred: true }));
  const res = await sendDemoRequest(req(pilot));
  assert.equal(res.body.received, true);
  const row = store.getLead(res.body.id);
  assert.equal(row.notify_status, 'pending');
  assert.equal(row.notify_attempts, 0);
  assert.equal(row.last_error, 'not_configured');
  assert.equal((await notifier.attempt(res.body.id)), 'pending');
});

test('un reintento idéntico no duplica la solicitud ni el aviso ya enviado', async () => {
  const { store, calls } = setup(async () => ({ ok: true }));
  const first = await sendDemoRequest(req(pilot));
  const second = await sendDemoRequest(req({ ...pilot, name: '  luis ', whatsapp: '+59170000000' }));
  assert.equal(second.body.id, first.body.id);
  assert.equal(second.body.duplicate, true);
  assert.equal(store.stats().total, 1);
  assert.equal(calls.length, 1); // el duplicado de una solicitud ya notificada no vuelve a avisar
  const other = await sendDemoRequest(req({ ...pilot, industry: 'Farmacia' }));
  assert.notEqual(other.body.id, first.body.id);
  assert.equal(store.stats().total, 2);
});

test('el duplicado de una solicitud con aviso pendiente reintenta el aviso, sin crear otra fila', async () => {
  let ok = false;
  const { store, calls } = setup(async () => (ok ? { ok: true } : { ok: false, code: 'timeout' }));
  const first = await sendDemoRequest(req(pilot));
  assert.equal(first.body.notification, 'queued');
  ok = true;
  const retry = await sendDemoRequest(req(pilot));
  assert.equal(retry.body.id, first.body.id);
  assert.equal(retry.body.notification, 'sent');
  assert.equal(store.stats().total, 1);
  assert.equal(calls.length, 2);
});

test('si la escritura durable falla no se afirma recepción', async () => {
  const dir = freshDir();
  const store = openStore(dir);
  const notifier = createNotifier({ store, log: () => {}, send: async () => ({ ok: true }) });
  store.close(); // base cerrada: toda escritura lanza
  setRuntimeForTests({ store, notifier });
  const originalError = console.error; console.error = () => {};
  try {
    const res = await sendDemoRequest(req(pilot));
    assert.equal(res.status, 503);
    assert.equal(res.body.received, undefined);
    assert.equal(res.body.error, 'storage_unavailable');
  } finally { console.error = originalError; }
});

test('recuperación: los avisos pendientes se reintentan tras reiniciar, con backoff y límite de intentos', async () => {
  const dir = freshDir();
  let store = openStore(dir);
  let notifier = createNotifier({ store, log: () => {}, send: async () => ({ ok: false, code: 'network_error' }) });
  setRuntimeForTests({ store, notifier });
  const res = await sendDemoRequest(req(pilot));
  const id = res.body.id;
  assert.equal(store.getLead(id).notify_status, 'failed');
  store.close(); // «reinicio del servidor»
  store = openStore(dir);
  assert.equal(store.getLead(id).name, 'Luis'); // los datos sobreviven
  assert.equal(store.dueNotifications(Date.now(), 5).length, 0); // aún no toca (backoff)
  let delivered = 0;
  notifier = createNotifier({ store, log: () => {}, send: async () => { delivered += 1; return { ok: true }; } });
  await notifier.tick(Date.now() + BACKOFF_MS[0] + 1000);
  assert.equal(delivered, 1);
  assert.equal(store.getLead(id).notify_status, 'sent');
  await notifier.tick(Date.now() + 10 * 86_400_000);
  assert.equal(delivered, 1); // no reenvía lo ya enviado

  // límite de intentos → dead; requeue lo vuelve a poner en cola
  const dead = store.insertLead(validate({ ...pilot, name: 'Otro' })).id;
  const failing = createNotifier({ store, log: () => {}, send: async () => ({ ok: false, code: 'resend_http_500' }) });
  let now = Date.now();
  for (let i = 0; i < MAX_ATTEMPTS; i += 1) { now += 30 * 86_400_000; await failing.tick(now); }
  assert.equal(store.getLead(dead).notify_status, 'dead');
  assert.equal(store.getLead(dead).notify_attempts, MAX_ATTEMPTS);
  assert.equal(store.requeue(dead), 1);
  assert.equal(store.getLead(dead).notify_status, 'pending');
  store.close();
});

test('el aviso usa Idempotency-Key y los errores se guardan como códigos acotados', async () => {
  let seen;
  const env = { RESEND_API_KEY: 'test-key', RESEND_FROM_EMAIL: 'YUPPI <a@example.com>', YUPPI_DEMO_RECIPIENT: 'b@example.com' };
  const ok = await sendNotification('abc-123', validate(pilot), { env, fetchImpl: async (url, init) => { seen = init; return { ok: true }; } });
  assert.equal(ok.ok, true);
  assert.equal(seen.headers['Idempotency-Key'], 'yupi-lead-abc-123');
  assert.equal(JSON.parse(seen.body).reply_to, undefined);
  assert.deepEqual((await sendNotification('x', validate(pilot), { env, fetchImpl: async () => ({ ok: false, status: 503 }) })).code, 'resend_http_503');
  assert.deepEqual((await sendNotification('x', validate(pilot), { env, fetchImpl: async () => { throw new Error('secreto: re_live_123 jose@example.com'); } })).code, 'network_error');
  assert.equal((await sendNotification('x', validate(pilot), { env: {} })).code, 'not_configured');
  assert.equal(sanitizeError('Error: boom con datos personales'), 'unknown_error');
});

test('honeypot y validación no escriben en la base; los datos no se guardan en los registros', async () => {
  const { store } = setup(async () => ({ ok: true }));
  assert.equal((await sendDemoRequest(req({ ...pilot, website: 'http://spam' }))).status, 200);
  assert.equal((await sendDemoRequest(req({ ...pilot, consent: false }))).status, 400);
  assert.equal((await sendDemoRequest(req({ name: 'x' }))).status, 400);
  assert.equal(store.stats().total, 0);
});

test('límite por IP y global; la IP detrás del proxy sale de la última entrada de X-Forwarded-For', async () => {
  setup(async () => ({ ok: true }));
  const ip = '203.0.113.50';
  for (let i = 0; i < 3; i += 1) assert.equal((await sendDemoRequest(req({ ...pilot, name: `P${i}` }, ip))).status, 200);
  assert.equal((await sendDemoRequest(req({ ...pilot, name: 'P9' }, ip))).status, 429);
  const spoof = { headers: { 'x-forwarded-for': '1.2.3.4, 198.51.100.7' }, socket: { remoteAddress: '172.18.0.2' } };
  assert.equal(clientIp(spoof, 0), '172.18.0.2'); // sin proxy de confianza se ignora la cabecera
  assert.equal(clientIp(spoof, 1), '198.51.100.7'); // la entrada añadida por Caddy, no la que escribió el visitante
  assert.equal(clientIp({ headers: {}, socket: { remoteAddress: '172.18.0.2' } }, 1), '172.18.0.2');
  assert.equal(checkRateLimit({ headers: {}, socket: { remoteAddress: '203.0.113.99' } }), true);
});

test('la base no admite inyección SQL, el archivo es privado y no vive dentro de public/ ni out/', () => {
  const dir = freshDir();
  const store = openStore(dir);
  const evil = validate({ ...pilot, name: "Robert'); DROP TABLE leads;--", message: "' OR 1=1 --" });
  const { id } = store.insertLead(evil);
  assert.equal(store.getLead(id).name, "Robert'); DROP TABLE leads;--");
  assert.equal(store.stats().total, 1);
  if (process.platform !== 'win32') assert.equal(statSync(store.file).mode & 0o077, 0);
  assert.throws(() => openStore('/srv/app/out/data'), /public\/ ni out\//);
  assert.throws(() => openStore('/srv/app/public'), /public\/ ni out\//);
  assert.notEqual(fingerprintOf({ ...evil }), fingerprintOf({ ...evil, name: 'otro' }));
  store.close();
});

test('administración: supresión, purga por antigüedad, copia de seguridad y exportación segura', () => {
  const dir = freshDir();
  const store = openStore(dir);
  const old = store.insertLead(validate({ ...pilot, name: 'Antigua' }), new Date('2026-01-01T00:00:00Z')).id;
  const recent = store.insertLead(validate({ ...pilot, name: 'Reciente', whatsapp: '+591 71111111' })).id;
  assert.equal(store.countOlderThan('2026-06-01T00:00:00Z'), 1);
  const backup = store.backupTo(join(dir, 'copia.sqlite'));
  assert.throws(() => store.backupTo(backup), /ya existe/);
  const copy = openStore(dir, { fileName: 'copia.sqlite' });
  assert.equal(copy.stats().total, 2);
  copy.close();
  assert.equal(store.purgeOlderThan('2026-06-01T00:00:00Z'), 1);
  assert.equal(store.getLead(old), undefined);
  assert.equal(store.deleteByDigits('59171111111'), 1);
  assert.equal(store.getLead(recent), undefined);
  assert.equal(store.stats().total, 0);
  store.close();
});
