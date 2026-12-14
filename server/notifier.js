import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildDemoRequestEmail } from './demo-request-email.js';

export const resendConfigured = (env = process.env) => Boolean(env.RESEND_API_KEY && env.RESEND_FROM_EMAIL && env.YUPPI_DEMO_RECIPIENT);

let logoBase64;
const logo = () => {
  if (logoBase64 === undefined) {
    try { logoBase64 = readFileSync(fileURLToPath(new URL('../public/yuppi-symbol.svg', import.meta.url))).toString('base64'); } catch { logoBase64 = null; }
  }
  return logoBase64;
};

/**
 * Envía el aviso por Resend. `Idempotency-Key` = id de la solicitud: si un reintento coincide con un envío que sí
 * llegó, Resend no duplica el correo. Devuelve { ok } o { ok:false, code } con un código acotado (sin texto del proveedor).
 */
export async function sendNotification(id, values, { fetchImpl = globalThis.fetch, env = process.env, timeoutMs = 8000 } = {}) {
  if (!resendConfigured(env)) return { ok: false, code: 'not_configured', deferred: true };
  const { html, text } = buildDemoRequestEmail(values);
  try {
    const response = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': `yupi-lead-${id}` },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        from: env.RESEND_FROM_EMAIL,
        to: [env.YUPPI_DEMO_RECIPIENT],
        ...(values.email ? { reply_to: values.email } : {}),
        subject: values.mode === 'pilot' ? 'Nueva solicitud del piloto · YUPPI' : 'Nueva solicitud de demostración · YUPPI',
        text,
        html,
        ...(logo() ? { attachments: [{ filename: 'yuppi-logo.svg', content: logo(), content_type: 'image/svg+xml', content_id: 'yuppi-logo' }] } : {}),
      }),
    });
    if (!response.ok) return { ok: false, code: `resend_http_${response.status}` };
    return { ok: true };
  } catch (error) {
    return { ok: false, code: error?.name === 'TimeoutError' ? 'timeout' : 'network_error' };
  }
}

/** Orquesta los intentos de notificación sobre la base: intento inmediato, reintentos con backoff y recuperación al arrancar. */
export function createNotifier({ store, send = sendNotification, log = (line) => console.log(line) }) {
  const inflight = new Set();

  async function attempt(id) {
    if (inflight.has(id)) return 'inflight';
    const row = await store.getLead(id);
    if (!row || row.notify_status === 'sent' || row.notify_status === 'dead') return row?.notify_status ?? 'missing';
    inflight.add(id);
    try {
      const result = await send(id, store.valuesOf(row));
      if (result.ok) {
        await store.markSent(id);
        log(`[leads] notify id=${id} status=sent`);
        return 'sent';
      }
      if (result.deferred) {
        await store.markDeferred(id, result.code);
        log(`[leads] notify id=${id} status=deferred reason=${result.code}`);
        return 'pending';
      }
      const { attempts, dead } = await store.markFailure(id, result.code);
      log(`[leads] notify id=${id} status=${dead ? 'dead' : 'failed'} attempts=${attempts} reason=${result.code}`);
      return dead ? 'dead' : 'failed';
    } finally {
      inflight.delete(id);
    }
  }

  async function tick(now = Date.now()) {
    for (const row of await store.dueNotifications(now, 5)) await attempt(row.id);
  }

  function start(intervalMs = 30_000) {
    tick().catch(() => {}); // recupera lo pendiente tras un reinicio
    const timer = setInterval(() => tick().catch(() => {}), intervalMs);
    timer.unref?.();
    return () => clearInterval(timer);
  }

  return { attempt, tick, start };
}
