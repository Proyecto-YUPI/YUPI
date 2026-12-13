import { openStore } from '../server/lead-store-factory.js';
import { replyJson } from '../server/send-demo-request.js';

// Comprueba que la base compartida acepta escrituras. Sin contadores ni datos.
export default async function handler(_request, response) {
  try {
    await openStore().checkWritable();
    replyJson(response, 200, { status: 'ok', storage: 'ok' });
  } catch {
    replyJson(response, 503, { status: 'degraded', storage: 'error' });
  }
}
