/**
 * Dirección del cliente para la limitación de solicitudes.
 * Detrás de Caddy, X-Forwarded-For llega con la dirección real del visitante como ÚLTIMA entrada (la añade el proxy).
 * Las entradas anteriores las puede escribir el propio visitante, así que solo se confía en las que añaden
 * proxies propios: TRUST_PROXY_HOPS = cuántos proxies de confianza hay delante (0 = ninguno; se usa el socket).
 */
export function clientIp(request, hops = Number(process.env.TRUST_PROXY_HOPS ?? (process.env.VERCEL ? 1 : 0))) {
  const socket = request.socket?.remoteAddress || 'unknown';
  if (!hops || hops < 1) return socket;
  const header = request.headers?.['x-forwarded-for'];
  const parts = (Array.isArray(header) ? header.join(',') : header || '').split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length < hops) return socket;
  return parts[parts.length - hops].slice(0, 64);
}
