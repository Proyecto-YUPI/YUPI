import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getRuntime, replyJson, sendDemoRequest } from './send-demo-request.js';
import { SECURITY_HEADERS, createStaticHandler, warmCompressionCache } from './static-handler.js';

// La landing se compila con Next.js (output: 'export') en ./out.
const root = resolve(fileURLToPath(new URL('../out', import.meta.url)));
const port = Number(process.env.PORT || 4173);
// Archivos nuevos (base de datos, copias) solo legibles por el usuario del proceso.
process.umask(0o077);
const serveStatic = createStaticHandler({ root });

const server = createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url || '/', 'http://localhost').pathname;

    if (pathname === '/health') {
      // El healthcheck falla si no se puede escribir en el volumen de solicitudes. Solo expone contadores, sin datos personales.
      try {
        const { store } = getRuntime();
        await store.checkWritable();
        const stats = await store.stats();
        replyJson(response, 200, { status: 'ok', storage: 'ok', pendingNotifications: stats.pending + stats.failed, deadNotifications: stats.dead });
      } catch {
        replyJson(response, 503, { status: 'degraded', storage: 'error' });
      }
      return;
    }

    if (pathname === '/api/send-demo-request') {
      try {
        const result = await sendDemoRequest(request);
        replyJson(response, result.status, result.body);
      } catch {
        replyJson(response, 500, { error: 'Email delivery failed.' });
      }
      return;
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { ...SECURITY_HEADERS, Allow: 'GET, HEAD' }).end('Method not allowed');
      return;
    }

    await serveStatic(request, response);
  } catch {
    if (!response.headersSent) response.writeHead(500, SECURITY_HEADERS);
    response.end('Server error');
  }
});

server.listen(port, '0.0.0.0', () => {
  console.log(`YUPPI listening on port ${port}`);
  try {
    getRuntime().notifier.start(); // recupera notificaciones pendientes y reintenta con backoff
  } catch {
    console.error('[leads] storage_unavailable al arrancar');
  }
  warmCompressionCache(root).catch(() => {});
});

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    server.close(() => { try { getRuntime().store.close(); } catch { /* ya cerrada */ } process.exit(0); });
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
