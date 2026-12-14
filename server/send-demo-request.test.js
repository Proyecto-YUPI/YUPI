import test from 'node:test';
import assert from 'node:assert/strict';
import { validate } from './send-demo-request.js';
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
  assert.ok(!/\bYUPI\b/.test(html + text) && /YUPPI/.test(html));
});
