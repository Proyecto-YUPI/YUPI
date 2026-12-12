import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildDemoRequestEmail } from './demo-request-email.js';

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

export function checkRateLimit(request, now = Date.now()) {
  const forwardedFor = request.headers?.['x-forwarded-for'];
  const address = (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor)?.split(',')[0]?.trim();
  const ip = address || request.socket?.remoteAddress || 'unknown';
  const recent = (requestsByIp.get(ip) ?? []).filter((timestamp) => now - timestamp < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) return false;
  recent.push(now);
  requestsByIp.set(ip, recent);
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

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  const recipient = process.env.YUPPI_DEMO_RECIPIENT;
  if (!apiKey || !from || !recipient) {
    return { status: 503, body: { error: 'Email delivery is not configured.' } };
  }

  const { html, text: plain } = buildDemoRequestEmail(values);
  const logoPath = fileURLToPath(new URL('../public/yuppi-symbol.svg', import.meta.url));
  const logo = readFileSync(logoPath).toString('base64');

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [recipient],
        ...(values.email ? { reply_to: values.email } : {}),
        subject: values.mode === 'pilot' ? 'Nueva solicitud del piloto · YUPI' : 'Nueva solicitud de demostración · YUPI',
        text: plain,
        html,
        attachments: [{
          filename: 'yuppi-logo.svg',
          content: logo,
          content_type: 'image/svg+xml',
          content_id: 'yuppi-logo',
        }],
      }),
    });
    if (!response.ok) return { status: 502, body: { error: 'Email delivery failed.' } };
    return { status: 200, body: { sent: true } };
  } catch {
    return { status: 502, body: { error: 'Email delivery failed.' } };
  }
}

export function replyJson(response, status, body) {
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.end(JSON.stringify(body));
}
