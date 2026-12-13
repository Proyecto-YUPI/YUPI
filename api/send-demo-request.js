import { replyJson, sendDemoRequest } from '../server/send-demo-request.js';

// Vercel Function. Guarda la solicitud en la base compartida (Upstash Redis) ANTES de avisar por correo.
// Sin credenciales de la base responde 503 y la página no afirma recepción.
export default async function handler(request, response) {
  const result = await sendDemoRequest(request);
  replyJson(response, result.status, result.body);
}
