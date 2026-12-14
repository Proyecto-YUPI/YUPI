import { resendConfigured } from '../server/notifier.js';
import { replyJson } from '../server/send-demo-request.js';

// Comprueba que el envío por correo está configurado (solo presencia de las variables; nunca sus valores).
export default function handler(_request, response) {
  const email = resendConfigured();
  replyJson(response, email ? 200 : 503, { status: email ? 'ok' : 'degraded', email: email ? 'configured' : 'missing' });
}
