import { clientIp } from './client-ip.js';
import { createNotifier, sendNotification } from './notifier.js';
import { fingerprintOf, openStore } from './lead-store.js';

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 3;
const requestsByIp = new Map();

// Formato anterior (retrocompatible): todos los campos obligatorios.
const legacyFields = [
  ['name', 100],
  ['business', 150],
  ['email', 254],
  ['industry', 100],
  ['message', 2000],
];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function readJsonBody(request) {
  if (request.body && typeof request.body === 'object') return request.body;
  if (typeof request.body === 'string') return JSON.parse(request.body);

  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 8192) throw Object.assign(new Error('Request body is too large.'), { status: 413 });
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

const GLOBAL_MAX_PER_HOUR = Number(process.env.LEADS_GLOBAL_MAX_PER_HOUR || 120);
const globalHits = [];

/** Límite por IP (3 cada 10 min) y global por hora; la IP sale de clientIp() (no se confía en cabeceras falsificables). */
export function checkRateLimit(request, now = Date.now()) {
  const ip = clientIp(request);
  if (requestsByIp.size > 5000) {
    for (const [key, hits] of requestsByIp) if (!hits.some((t) => now - t < WINDOW_MS)) requestsByIp.delete(key);
  }
  while (globalHits.length && now - globalHits[0] > 3_600_000) globalHits.shift();
  if (globalHits.length >= GLOBAL_MAX_PER_HOUR) return false;
  const recent = (requestsByIp.get(ip) ?? []).filter((timestamp) => now - timestamp < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) return false;
  recent.push(now);
  requestsByIp.set(ip, recent);
  globalHits.push(now);
  return true;
}

/** Texto recortado. Devuelve null si es inválido; '' si es opcional y está vacío. */
function text(payload, key, limit, { required = true } = {}) {
  const raw = payload[key];
  if (raw === undefined || raw === null || raw === '') return required ? null : '';
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  if (!value) return required ? null : '';
  return value.length > limit ? null : value;
}

/**
 * Dos formatos:
 *  - Piloto (nuevo): name, whatsapp, industry + consent === true;
 *    business, city, email y message son opcionales (se completan en el onboarding).
 *  - Anterior: name, business, email, industry y message (sin whatsapp), todos obligatorios.
 * Devuelve los valores normalizados o null.
 */
export function validate(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;

  if (typeof payload.whatsapp === 'string' && payload.whatsapp.trim()) {
    const name = text(payload, 'name', 100);
    const business = text(payload, 'business', 150, { required: false });
    const industry = text(payload, 'industry', 100);
    const city = text(payload, 'city', 80, { required: false });
    const whatsapp = text(payload, 'whatsapp', 20);
    const email = text(payload, 'email', 254, { required: false });
    const message = text(payload, 'message', 2000, { required: false });
    if ([name, business, industry, city, whatsapp, email, message].includes(null)) return null;
    if (!/^[+0-9 ()-]+$/.test(whatsapp)) return null;
    const digits = whatsapp.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) return null;
    if (email && !EMAIL.test(email)) return null;
    if (payload.consent !== true) return null;
    return {
      mode: 'pilot',
      name,
      business,
      industry,
      city,
      whatsapp,
      whatsappDigits: digits,
      email,
      message,
      locale: payload.locale === 'en' ? 'en' : 'es',
    };
  }

  const values = { mode: 'legacy' };
  for (const [key, limit] of legacyFields) {
    const value = text(payload, key, limit);
    if (value === null) return null;
    values[key] = value;
  }
  if (!EMAIL.test(values.email)) return null;
  return values;
}

let runtime;
/**
 * Dos modos:
 *  - Directo (Vercel o YUPI_MODE=direct): no hay almacenamiento durable; se envía el correo con Resend y solo se
 *    confirma si Resend aceptó el envío.
 *  - Con almacén (Docker): SQLite en YUPI_DATA_DIR, guardado antes del aviso (ver docs/PRODUCTION-READINESS.md).
 */
export function getRuntime() {
  if (!runtime) {
    if (process.env.VERCEL || process.env.YUPI_MODE === 'direct') runtime = { direct: true };
    else {
      const store = openStore();
      runtime = { store, notifier: createNotifier({ store }) };
    }
  }
  return runtime;
}
export function setRuntimeForTests(value) { runtime = value; }

/**
 * 1) valida, 2) guarda de forma durable, 3) intenta avisar por correo.
 * La respuesta distingue recepción (`received`, solo si la escritura quedó confirmada) de la entrega del aviso (`notification`).
 */
export async function sendDemoRequest(request) {
  if (request.method !== 'POST') return { status: 405, body: { error: 'Method not allowed.' } };
  if (!request.headers?.['content-type']?.includes('application/json')) {
    return { status: 415, body: { error: 'JSON is required.' } };
  }

  let payload;
  try {
    payload = await readJsonBody(request);
  } catch (error) {
    return { status: error.status ?? 400, body: { error: 'Invalid request.' } };
  }

  // Quietly ignore bots that fill the visually hidden form field.
  if (typeof payload?.website === 'string' && payload.website.trim()) {
    return { status: 200, body: { sent: true } };
  }

  const values = validate(payload);
  if (!values) return { status: 400, body: { error: 'Please check the form fields.' } };
  if (!checkRateLimit(request)) return { status: 429, body: { error: 'Please wait before sending another request.' } };

  let rt;
  try {
    rt = getRuntime();
  } catch {
    console.error('[leads] storage_unavailable');
    return { status: 503, body: { error: 'storage_unavailable' } };
  }

  if (rt.direct) {
    // Sin base de datos: solo se confirma si el correo fue aceptado por Resend. La clave de idempotencia sale del contenido,
    // así un reintento del comerciante no duplica el aviso.
    const id = fingerprintOf(values).slice(0, 32);
    const result = await sendNotification(id, values);
    console.log(`[leads] direct status=${result.ok ? 'sent' : 'failed'}${result.ok ? '' : ` reason=${result.code}`}`);
    if (result.ok) return { status: 200, body: { received: true, sent: true, notification: 'sent' } };
    if (result.code === 'not_configured') return { status: 503, body: { error: 'email_not_configured' } };
    return { status: 502, body: { error: 'email_delivery_failed' } };
  }

  let stored;
  try {
    stored = await rt.store.insertLead(values);
  } catch {
    // Sin escritura durable no se afirma que la solicitud fue recibida.
    console.error('[leads] storage_unavailable');
    return { status: 503, body: { error: 'storage_unavailable' } };
  }
  console.log(`[leads] stored id=${stored.id} duplicate=${stored.duplicate}`);

  let notification = stored.status === 'sent' ? 'sent' : 'queued';
  if (!stored.duplicate || stored.status !== 'sent') {
    try {
      const outcome = await rt.notifier.attempt(stored.id);
      notification = outcome === 'sent' ? 'sent' : 'queued';
    } catch {
      notification = 'queued';
    }
  }
  return { status: 200, body: { received: true, id: stored.id, duplicate: stored.duplicate, notification, sent: notification === 'sent' } };
}

export function replyJson(response, status, body) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.end(JSON.stringify(body));
}
