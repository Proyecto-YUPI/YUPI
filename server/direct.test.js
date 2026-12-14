import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/send-demo-request.js';
import health from '../api/health.js';
import { sendDemoRequest, setRuntimeForTests } from './send-demo-request.js';

// Modo de Vercel: sin base de datos; se confirma solo si Resend acepta el correo.
const saved = { ...process.env };
const originalFetch = globalThis.fetch;
const originalLog = console.log; const originalError = console.error;
test.before(() => { console.log = () => {}; console.error = () => {}; });
test.after(() => { process.env = saved; globalThis.fetch = originalFetch; console.log = originalLog; console.error = originalError; });
test.beforeEach(() => {
  process.env.VERCEL = '1';
  Object.assign(process.env, { RESEND_API_KEY: 'clave-ficticia', RESEND_FROM_EMAIL: 'YUPPI <a@example.com>', YUPPI_DEMO_RECIPIENT: 'b@example.com' });
  setRuntimeForTests(undefined);
});

const lead = { name: 'Comerciante Ficticio', whatsapp: '+591 70000007', industry: 'Tienda / abarrotes', consent: true };
let n = 0;
const req = (body, xff = `198.51.100.${++n}`) => ({ method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': xff }, socket: { remoteAddress: '10.0.0.1' }, body });

test('Resend acepta el correo: se confirma y la clave de idempotencia depende del contenido', async () => {
  const seen = [];
  globalThis.fetch = async (url, init) => { seen.push({ url, init }); return { ok: true }; };
  const a = await sendDemoRequest(req(lead));
  const b = await sendDemoRequest(req({ ...lead, name: ' comerciante ficticio ' }));
  assert.equal(a.status, 200); assert.equal(a.body.received, true); assert.equal(a.body.sent, true);
  assert.equal(seen.length, 2);
  assert.equal(seen[0].url, 'https://api.resend.com/emails');
  assert.equal(seen[0].init.headers['Idempotency-Key'], seen[1].init.headers['Idempotency-Key']); // mismo contenido, misma clave
  assert.deepEqual(JSON.parse(seen[0].init.body).to, ['b@example.com']);
  assert.equal(b.status, 200);
});

test('si Resend falla o no hay configuración NO se confirma el envío', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 502 });
  const failed = await sendDemoRequest(req(lead));
  assert.equal(failed.status, 502); assert.equal(failed.body.received, undefined); assert.equal(failed.body.error, 'email_delivery_failed');
  globalThis.fetch = async () => { throw new Error('red caída'); };
  assert.equal((await sendDemoRequest(req(lead))).status, 502);
  delete process.env.RESEND_API_KEY;
  const none = await sendDemoRequest(req(lead));
  assert.equal(none.status, 503); assert.equal(none.body.error, 'email_not_configured'); assert.equal(none.body.received, undefined);
});

test('validación, consentimiento y honeypot no llaman a Resend', async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; return { ok: true }; };
  assert.equal((await sendDemoRequest(req({ ...lead, consent: false }))).status, 400);
  assert.equal((await sendDemoRequest(req({ name: 'x' }))).status, 400);
  assert.equal((await sendDemoRequest(req({ ...lead, website: 'http://spam' }))).status, 200);
  assert.equal(calls, 0);
});

test('en Vercel el límite usa la IP real de X-Forwarded-For (visitantes distintos no comparten cupo)', async () => {
  globalThis.fetch = async () => ({ ok: true });
  const a = '203.0.113.201'; const b = '203.0.113.202';
  for (let i = 0; i < 3; i += 1) assert.equal((await sendDemoRequest(req({ ...lead, name: `P${i}` }, a))).status, 200);
  assert.equal((await sendDemoRequest(req({ ...lead, name: 'P9' }, a))).status, 429);
  assert.equal((await sendDemoRequest(req({ ...lead, name: 'Otro' }, b))).status, 200);
});

function fakeRes() { return { statusCode: 0, headers: {}, body: '', setHeader(k, v) { this.headers[k] = v; }, end(x) { this.body = x; } }; }

test('las funciones de Vercel responden con el contrato esperado y health no revela valores', async () => {
  globalThis.fetch = async () => ({ ok: true });
  const res = fakeRes();
  await handler(req(lead), res); // Vercel entrega el cuerpo JSON ya interpretado
  assert.equal(res.statusCode, 200); assert.equal(JSON.parse(res.body).received, true);
  assert.equal(res.headers['Cache-Control'], 'no-store');
  let h = fakeRes(); health({}, h);
  assert.equal(h.statusCode, 200); assert.deepEqual(JSON.parse(h.body), { status: 'ok', email: 'configured' });
  delete process.env.YUPPI_DEMO_RECIPIENT;
  h = fakeRes(); health({}, h);
  assert.equal(h.statusCode, 503); assert.ok(!h.body.includes('example.com'));
});
