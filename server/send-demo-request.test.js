import test from 'node:test';
import assert from 'node:assert/strict';
import { validate, sendDemoRequest } from './send-demo-request.js';
import { buildDemoRequestEmail } from './demo-request-email.js';

const legacy = { name: 'Ana', business: 'Ferretería Sol', email: 'ana@example.com', industry: 'Ferretería', message: 'Quiero ordenar mi inventario' };
const pilot = { name: 'Luis', business: 'Tienda Luz', whatsapp: '+591 7 000 0000', city: 'El Alto', industry: 'Tienda / abarrotes', consent: true };
const minimal = { name: 'Rosa', whatsapp: '+591 70000001', industry: 'Farmacia', consent: true }; // formulario simplificado

test('el formato anterior sigue siendo válido (retrocompatibilidad)', () => {
  const values = validate(legacy);
  assert.equal(values.mode, 'legacy');
  assert.equal(values.email, 'ana@example.com');
  assert.equal(validate({ ...legacy, email: 'no-es-correo' }), null);
  assert.equal(validate({ ...legacy, message: '' }), null);
  assert.equal(validate({ ...legacy, name: undefined }), null);
});

test('el formato del piloto exige WhatsApp, ciudad y consentimiento; correo y mensaje son opcionales', () => {
  const values = validate(pilot);
  assert.equal(values.mode, 'pilot');
  assert.equal(values.whatsappDigits, '59170000000');
  assert.equal(values.email, '');
  assert.equal(validate({ ...pilot, consent: false }), null);
  assert.equal(validate({ ...pilot, consent: 'true' }), null);
  assert.equal(validate({ ...pilot, industry: '' }), null);
  const lean = validate(minimal);
  assert.equal(lean.mode, 'pilot');
  assert.equal(lean.business, '');
  assert.equal(lean.city, '');
  assert.equal(validate({ ...minimal, consent: false }), null);
  assert.equal(validate({ ...pilot, whatsapp: '123' }), null);
  assert.equal(validate({ ...pilot, whatsapp: 'abc 7000000' }), null);
  assert.equal(validate({ ...pilot, email: 'mal' }), null);
  assert.equal(validate({ ...pilot, email: 'luis@example.com', message: 'hola' }).email, 'luis@example.com');
});

test('se rechazan tipos inválidos, campos largos y cargas que no son objetos', () => {
  assert.equal(validate(null), null);
  assert.equal(validate([]), null);
  assert.equal(validate({ ...pilot, name: 5 }), null);
  assert.equal(validate({ ...pilot, name: 'x'.repeat(101) }), null);
});

test('el correo del formulario simplificado omite los campos vacíos', () => {
  const { html, text } = buildDemoRequestEmail(validate(minimal));
  assert.ok(!/Negocio|Ciudad|Correo/.test(text));
  assert.ok(html.includes('wa.me/59170000001'));
});

test('el correo escapa HTML y muestra el WhatsApp del formato nuevo', () => {
  const { html, text } = buildDemoRequestEmail(validate({ ...pilot, name: '<b>Luis</b>' }));
  assert.ok(!html.includes('<b>Luis</b>'));
  assert.ok(html.includes('wa.me/59170000000'));
  assert.ok(text.includes('Ciudad: El Alto'));
  assert.ok(!/YUPPI/.test(html + text));
});

function request(body, ip) {
  return { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body };
}

test('honeypot: responde 200 sin enviar nada', async () => {
  const original = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => { called = true; return { ok: true }; };
  try {
    const result = await sendDemoRequest(request({ ...pilot, website: 'http://spam' }, '10.0.0.1'));
    assert.equal(result.status, 200);
    assert.equal(called, false);
  } finally { globalThis.fetch = original; }
});

test('si Resend falla no se informa éxito; si no hay configuración responde 503', async () => {
  const original = globalThis.fetch;
  const env = { ...process.env };
  try {
    delete process.env.RESEND_API_KEY;
    assert.equal((await sendDemoRequest(request(pilot, '10.0.0.2'))).status, 503);
    Object.assign(process.env, { RESEND_API_KEY: 'test-key', RESEND_FROM_EMAIL: 'YUPI <a@example.com>', YUPPI_DEMO_RECIPIENT: 'b@example.com' });
    globalThis.fetch = async () => ({ ok: false });
    assert.equal((await sendDemoRequest(request(pilot, '10.0.0.3'))).status, 502);
    let sent;
    globalThis.fetch = async (url, init) => { sent = JSON.parse(init.body); return { ok: true }; };
    const ok = await sendDemoRequest(request(pilot, '10.0.0.4'));
    assert.equal(ok.status, 200);
    assert.equal(sent.reply_to, undefined); // sin correo no hay reply_to
    assert.deepEqual(sent.to, ['b@example.com']);
    const legacySent = await sendDemoRequest(request(legacy, '10.0.0.5'));
    assert.equal(legacySent.status, 200);
    assert.equal(sent.reply_to, 'ana@example.com');
  } finally {
    globalThis.fetch = original;
    process.env = env;
  }
});

test('límite de solicitudes por IP y validación de método y tipo', async () => {
  const original = globalThis.fetch;
  Object.assign(process.env, { RESEND_API_KEY: 'k', RESEND_FROM_EMAIL: 'a@example.com', YUPPI_DEMO_RECIPIENT: 'b@example.com' });
  globalThis.fetch = async () => ({ ok: true });
  try {
    for (let i = 0; i < 3; i += 1) assert.equal((await sendDemoRequest(request(pilot, '10.9.9.9'))).status, 200);
    assert.equal((await sendDemoRequest(request(pilot, '10.9.9.9'))).status, 429);
    assert.equal((await sendDemoRequest({ method: 'GET', headers: {} })).status, 405);
    assert.equal((await sendDemoRequest({ method: 'POST', headers: { 'content-type': 'text/plain' } })).status, 415);
    assert.equal((await sendDemoRequest(request({ ...pilot, consent: false }, '10.8.8.8'))).status, 400);
  } finally { globalThis.fetch = original; }
});
