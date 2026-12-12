import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replyJson, sendDemoRequest } from './send-demo-request.js';
import { SECURITY_HEADERS, createStaticHandler, warmCompressionCache } from './static-handler.js';

// La landing se compila con Next.js (output: 'export') en ./out.
const root = resolve(fileURLToPath(new URL('../out', import.meta.url)));
const port = Number(process.env.PORT || 4173);
const serveStatic = createStaticHandler({ root });

const server = createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url || '/', 'http://localhost').pathname;

    if (pathname === '/health') {
      replyJson(response, 200, { status: 'ok' });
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
  console.log(`YUPI listening on port ${port}`);
  warmCompressionCache(root).catch(() => {});
});
