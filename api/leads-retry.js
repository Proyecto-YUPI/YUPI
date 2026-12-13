import { createNotifier } from '../server/notifier.js';
import { openStore } from '../server/lead-store-factory.js';
import { replyJson } from '../server/send-demo-request.js';

// Vercel Cron: reintenta los avisos de correo pendientes. Vercel envía `Authorization: Bearer $CRON_SECRET`.
// Sin CRON_SECRET configurado el endpoint no hace nada (evita que cualquiera lo dispare).
export default async function handler(request, response) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return replyJson(response, 503, { error: 'cron_not_configured' });
  if (request.headers.authorization !== `Bearer ${secret}`) return replyJson(response, 401, { error: 'unauthorized' });
  try {
    const store = openStore();
    await createNotifier({ store }).tick(Date.now());
    const stats = await store.stats();
    return replyJson(response, 200, { ok: true, pending: stats.pending + stats.failed, dead: stats.dead });
  } catch {
    return replyJson(response, 503, { error: 'storage_unavailable' });
  }
}
