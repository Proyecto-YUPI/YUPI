# YUPI en Vercel

**Estado:** compatible con Vercel **una vez configurados los pasos externos de la sección 3**. Sin la base compartida, el formulario responde 503 y la página **no** afirma que la solicitud fue recibida. Nada de esto se ha desplegado.

## 1. Lo que se encontró (solo lectura, 13/12/2026)

| Elemento | Hallazgo |
| --- | --- |
| DNS | `yuppi.tecnologia.bo` → `64.29.17.65` y `216.198.79.1` (Vercel). `www.yuppi.tecnologia.bo` → `216.198.79.1` |
| Dominio primario | **`https://www.yuppi.tecnologia.bo`**: el apex responde `308` hacia `www`. Por eso el canonical, el sitemap y Open Graph usan `www` |
| Landing publicada | Vite (`/assets/index-*.js`), título «YUPPI — AI-powered commerce infrastructure», sin canonical, sin `robots.txt` ni `sitemap.xml` (404). Último despliegue: 13/12/2026 16:29 UTC |
| Función existente | `GET /api/send-demo-request` → `405 {"error":"Method not allowed."}` (la función de la landing anterior) |
| Repositorio | `Proyecto-YUPI/YUPI`: `main` = `a9380d5` (Vite + Docker), `yupi-techstars-landing` = `ed03aec`. Sin `vercel.json` ni `.vercel/` en ninguna rama; la configuración vive en el panel de Vercel |
| Rama de producción | **No verificable sin acceso al proyecto de Vercel.** Hay que confirmarla en *Settings → Git → Production Branch* |

## 2. Qué incluye este repositorio para Vercel

- **`vercel.json`** (anula los ajustes del panel): `framework: null` (Other), `installCommand: npm ci`, `outputDirectory: out`, `cleanUrls`, y `buildCommand` que ejecuta `verify-build-env` → `next build` → `rsc-aliases` → `verify-seo` (**el despliegue falla si falta el dominio o el SEO no verifica**). También cabeceras de seguridad/CSP, caché de `/_next/static` y `/media`, `Content-Type: text/vtt` para los subtítulos y un cron diario.
- **Exportación estática** (`next.config.mjs`, `output: 'export'`) → `out/`. Los videos MP4 se sirven desde la CDN de Vercel con solicitudes Range, y los `.vtt` con el tipo correcto.
- **`scripts/rsc-aliases.mjs`:** crea copias planas (`__next.<clave>.<segmento>.txt`) de las cargas de precarga de Next, que los hosts estáticos genéricos no resuelven; evita 404 en consola.
- **Funciones** (`api/`): `send-demo-request.js` (mismo contrato que antes: honeypot, validación, consentimiento, 400/405/413/415/429/503), `leads-retry.js` (cron de reintentos, protegido por `CRON_SECRET`) y `health.js`.
- **Almacén durable compartido** (`server/lead-store-redis.js`): Redis gestionado (Upstash) por su API REST, **sin dependencias nuevas**. La función **guarda primero** y avisa por correo después; los duplicados devuelven el mismo `id`; el límite por IP (3 cada 10 min) y el global por hora viven en esa base (en Vercel la memoria no se comparte). En Vercel **nunca** se usa SQLite ni `/tmp`: si faltan credenciales, el envío responde 503.
- La implementación Docker/SQLite se conserva intacta (`LEADS_STORE` por defecto `sqlite` fuera de Vercel).

## 3. Configuración externa que debe hacerse (no simulada)

1. **Base compartida:** en Vercel → *Storage / Marketplace* → **Upstash Redis** (plan gratuito) → conectar al proyecto. Define `KV_REST_API_URL` y `KV_REST_API_TOKEN` (también se aceptan `UPSTASH_REDIS_REST_URL/TOKEN`). Es la única alternativa durable que no exige un servidor propio; el Postgres del backend vive en el VPS y no es accesible desde Vercel. *Alternativas equivalentes:* Neon Postgres o Vercel Blob privado (requerirían otro adaptador).
   - Recomendado activar el respaldo/«eviction: off» según el plan; en el plan gratuito **no hay copias automáticas**: programar `leads-cli.js backup` periódico (ver 6).
2. **Variables de entorno** (Production):

   | Variable | Valor | Notas |
   | --- | --- | --- |
   | `NEXT_PUBLIC_SITE_URL` | `https://www.yuppi.tecnologia.bo` | Visible en el HTML; se lee en el build |
   | `NEXT_PUBLIC_WHATSAPP_NUMBER` | *(vacío)* | Hasta tener número autorizado |
   | `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Los inyecta la integración Upstash | Secretas |
   | `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `YUPPI_DEMO_RECIPIENT` | Valores del equipo | Secretas; sin ellas las solicitudes se guardan y quedan `pending` |
   | `TRUST_PROXY_HOPS` | `1` | Vercel entrega la IP real del visitante en `X-Forwarded-For` |
   | `CRON_SECRET` | Cadena aleatoria larga | Vercel la envía como `Authorization: Bearer …` al cron |
   | `LEADS_GLOBAL_MAX_PER_HOUR` | *(opcional, 120)* | |

3. **Proyecto:** *Settings → General*: Framework = Other (ya lo fija `vercel.json`), Node.js **22.x**, *Root Directory* = raíz del repositorio. *Settings → Git → Production Branch* = la rama que se apruebe (hoy probablemente `main`). El panel no necesita `Build Command` ni `Output Directory`: los aporta `vercel.json`.
4. **Dominio:** conservar el actual: `www.yuppi.tecnologia.bo` como primario y el apex con redirección 308 hacia `www`. **No cambiar el DNS** (ya apunta a Vercel).
5. **Cron:** en el plan *Hobby* Vercel solo permite ejecuciones **diarias** (`0 13 * * *`); el reintento inmediato ocurre al recibir la solicitud y el cron cubre los avisos que fallen. En *Pro* se puede acortar el intervalo en `vercel.json`.
6. **Administración y respaldo (local, sin API pública):**
   ```bash
   vercel env pull .env.vercel        # cuenta con acceso; contiene secretos: no subir a Git
   set -a; . ./.env.vercel; set +a
   LEADS_STORE=redis node --disable-warning=ExperimentalWarning server/leads-cli.js stats
   … list | show <id> | export --out leads.csv | delete <id> | purge --older-than-days N | backup copia.json
   ```
   (`backup` escribe un JSON con datos personales: cifrarlo y borrarlo al terminar.)

## 4. Verificación hecha en local (sin desplegar)

- Build con la orden exacta de `vercel.json` y dominio `www`: pasa `verify-build-env` y `verify-seo`.
- Pruebas automáticas con un servidor Upstash simulado: guardado, deduplicación, backoff y recuperación entre «instancias», administración, límite compartido, 503 sin base, selección de almacén (Vercel ⇒ Redis, nunca SQLite), cron con `CRON_SECRET` y health.
- **No verificado** (requiere cuenta/servicio): conexión real con Upstash, envío real por Resend, despliegue real en Vercel.

## 5. Bloqueadores reales para publicar en Vercel

1. Crear/conectar la base **Upstash Redis** al proyecto de Vercel (acción en la cuenta).
2. Confirmar la **rama de producción** y quién tiene acceso al proyecto de Vercel (no se pudo inspeccionar).
3. Cargar las variables privadas (Resend, `CRON_SECRET`) y la prueba única de Resend (autorización pendiente).
4. Decisión humana sobre el reemplazo de la landing anterior (hoy en producción) y revisión legal del aviso de privacidad.

## 5b. Rollback en Vercel

*Deployments →* promover de nuevo el despliegue anterior («Promote to Production» / «Instant Rollback»). Los datos viven en Upstash, independientes del despliegue. Si se revierte a la landing anterior (Vite), su función antigua **no guarda** solicitudes: exportar antes (`leads-cli.js backup`).
