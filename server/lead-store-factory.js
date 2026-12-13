import { openStore as openSqliteStore } from './lead-store.js';
import { openRedisStore, redisConfigFromEnv } from './lead-store-redis.js';

/**
 * Elige el almacén durable según el entorno:
 *  - Vercel (VERCEL=1): SIEMPRE Redis compartido. Sin credenciales falla (503 al enviar): nunca se usa /tmp ni SQLite.
 *  - Docker/servidor propio: SQLite en el volumen YUPI_DATA_DIR (o Redis si LEADS_STORE=redis).
 */
export function openStore(...args) {
  const kind = (process.env.LEADS_STORE || (process.env.VERCEL ? 'redis' : 'sqlite')).toLowerCase();
  if (kind === 'redis') {
    const config = redisConfigFromEnv();
    if (!config) throw new Error('Falta la base compartida: define KV_REST_API_URL y KV_REST_API_TOKEN (Upstash Redis).');
    return openRedisStore(config);
  }
  return openSqliteStore(...args);
}
