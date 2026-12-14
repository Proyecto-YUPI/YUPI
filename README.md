# YUPPI — landing comercial (v2)

Landing bilingüe (español por defecto, inglés secundario) para captar comerciantes de Bolivia: ferreterías, tiendas, distribuidores y farmacias. Muestra grabaciones reales del producto, hechas en un entorno de pruebas, y recoge solicitudes para el programa piloto.

## Arquitectura

- **Next.js 16 (App Router) con exportación estática** (`output: 'export'`) → HTML prerenderizado en `out/`. No hay servidor de aplicaciones de Next.
- **React 19, Tailwind CSS 4 (+ CSS propio), Motion y Lucide React.** Motion se carga bajo demanda solo en escritorio (inclinación del hero con el puntero); el resto del movimiento es CSS, incluidas las animaciones por scroll con `animation-timeline` (mejora progresiva) y `prefers-reduced-motion`.
- **Servidor Node existente** (`server/production-server.js`, puerto `4173`): sirve `out/`, `/health` y `POST /api/send-demo-request` (Resend). Nuevo `server/static-handler.js`: URLs limpias, 404 real, MIME (mp4, webm, vtt, woff2…), solicitudes **HTTP Range**, ETag/304, compresión Brotli/gzip de texto, caché (`/_next/static` inmutable, `/media` 7 días) y cabeceras de seguridad.
- **Fuentes locales** (Manrope y Fraunces, licencia OFL, desde `@fontsource-variable`) en `src/app/fonts/`.

```
src/
  app/(es)/…            páginas en español: /, /privacidad, /ferreterias, /tiendas, /distribuidores, /farmacias
  app/(en)/en/…         inglés: /en, /en/privacy
  app/globals.css       sistema visual (tokens de marca, 3D, escena del hero, reproductor, responsive)
  components/           HomePage (6 bloques), HeroStage + HeroFlow (escena animada), DemoShowcase y VideoPlayer
                        (reproductor propio), PilotForm, MobileCta, IndustryPage, …
  content/              es.js, en.js, industries.js, privacy.js (todo el texto)
  lib/                  site.js, seo.js, analytics.js, media.js (casos y subtítulos), fonts.js
  demo.js, demo.test.js lógica y pruebas del simulador anterior (fuera de la experiencia principal)
server/                 producción: estáticos, Range, Resend, pruebas
public/media/           video (MP4), miniaturas y recortes WebP · public/og/ imagen social
scripts/                prepare-media.sh, build-media-manifest.mjs
docs/                   media-manifest.md / .json
```

El simulador conceptual antiguo ya no aparece en la página. `src/demo.js` y su prueba se conservan hasta confirmar que no se necesitan.

## Ejecutar en local

```powershell
npm.cmd ci
npm.cmd run build          # genera ./out
npm.cmd start              # http://127.0.0.1:4173 (mismo servidor que producción)
npm.cmd run dev            # solo diseño, con recarga; /api/send-demo-request no existe en este modo
npm.cmd test               # pruebas del formulario, del servidor y del simulador anterior
```

> **Windows:** ejecuta `next build` desde una terminal cuyo directorio tenga la unidad en mayúscula (`E:\…`, no `e:\…`). Con minúscula, Next/Turbopack carga React dos veces y falla con `Cannot read properties of null (reading 'useContext')` al prerenderizar `/_global-error`. No ocurre en Docker/Linux.

### Variables de compilación (públicas)

| Variable | Efecto |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Dominio definitivo (`https://www.yuppi.tecnologia.bo`) sin `/` final. Next lo incorpora al HTML **durante el build**; en Docker es un `ARG` con ese valor por defecto y la imagen falla si no verifica (`scripts/verify-build-env.mjs`, `scripts/verify-seo.mjs`). |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Número comercial autorizado (solo dígitos con código de país). Vacío = no aparece ningún enlace a WhatsApp. |

En Docker se pasan con `--build-arg`.

### Solicitudes comerciales (SQLite + Resend)

`POST /api/send-demo-request` **guarda primero** la solicitud validada en SQLite (`YUPI_DATA_DIR`, volumen `/data` en Docker) y **después** intenta avisar por correo con Resend. La respuesta distingue recepción de entrega:

```json
{ "received": true, "id": "…", "duplicate": false, "notification": "sent" | "queued", "sent": true | false }
```

- La interfaz solo dice «Recibimos tu solicitud» si el servidor confirmó el guardado; si la escritura falla responde `503 storage_unavailable`.
- Si Resend falla o no está configurado, la solicitud queda guardada (`failed`/`pending`) y se reintenta con backoff (1 min, 5 min, 15 min, 1 h, 6 h; luego `dead`). Tras un reinicio se recuperan los pendientes. Un reintento idéntico del comerciante no crea otra fila.
- Aceptados: **piloto** (`name`, `whatsapp`, `industry`, `consent: true`; opcionales `business`, `city`, `email`, `message`, `locale`) y el **formato anterior** (`name`, `business`, `email`, `industry`, `message`). Se conservan honeypot (`website`), límite por IP (3 cada 10 min) y global por hora, tope de 8 KB y las respuestas 400/405/413/415/429.
- Administración local (sin API pública): `docker exec -it <contenedor> node server/leads-cli.js stats|list|show|export|notify-pending|requeue|delete|purge|backup`. Ver [docs/PRODUCTION-READINESS.md](docs/PRODUCTION-READINESS.md) para backup, restauración, retención y rollback.
- Variables privadas (nombres sin cambios): `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `YUPPI_DEMO_RECIPIENT`. Operativas: `YUPI_DATA_DIR`, `TRUST_PROXY_HOPS` (`1` detrás de Caddy), `LEADS_GLOBAL_MAX_PER_HOUR`.

## Vercel

`vercel.json` y `api/` preparan la publicación en Vercel: exportación estática + una función que envía el correo directamente con Resend (sin base de datos ni cron; solo confirma si Resend aceptó el envío). Detalle y rollback: [docs/VERCEL.md](docs/VERCEL.md). El dominio primario y canonical es `https://www.yuppi.tecnologia.bo` (el apex redirige a `www`).

## Docker / Caddy

```bash
docker build -t yupi-landing .                      # NEXT_PUBLIC_SITE_URL=https://www.yuppi.tecnologia.bo por defecto; verifica el SEO al compilar
docker compose -f docker-compose.lab.yml up -d --build   # laboratorio con volumen persistente en 127.0.0.1:4175
```

Puerto 4173, `/health` (falla si no hay escritura en el volumen) y la integración con Caddy no cambian. El compose de producción no está en este repositorio: el diff propuesto está en [docs/PRODUCTION-READINESS.md](docs/PRODUCTION-READINESS.md).

## Medición (privacidad)

`src/lib/analytics.js` emite eventos agregados (`cta_click`, `demo_select`, `demo_play`, `form_start`, `form_submit`, `contact_click`) como `CustomEvent('yupi:analytics')` en `window`. No instala servicios externos ni cookies, y solo acepta propiedades de una lista cerrada (ubicación, destino, caso, idioma, orientación): nunca nombres, teléfonos, correos ni contenido de conversaciones. Para conectar una herramienta (con aprobación) basta escuchar ese evento.

## Recursos audiovisuales

Ver [`docs/media-manifest.md`](docs/media-manifest.md). Las demostraciones son grabaciones de un entorno de pruebas con WhatsApp **simulado**, voz sintética y datos ficticios, y así se rotulan en la página.

## Riesgos y pendientes

Estado de lanzamiento, bloqueadores y decisión GO/NO-GO: [docs/PRODUCTION-READINESS.md](docs/PRODUCTION-READINESS.md).

1. **Resend sin probar con credenciales reales** (no hay configuración autorizada); las solicitudes ya no se pierden si falla.
2. **Compose/Caddy de producción no localizado** y posible conflicto del dominio con el BFF del backend.
3. **Aviso de privacidad** sin revisión legal ni datos del responsable (razón social, domicilio, canal oficial, plazo de conservación).
4. **Número de WhatsApp comercial pendiente:** hasta definirlo no se muestra ningún enlace a WhatsApp.
5. **Páginas por rubro solo en español.**
6. **Rate limit en memoria:** se reinicia con cada despliegue; detrás de Caddy requiere `TRUST_PROXY_HOPS=1`.
7. **Peso del repositorio:** ≈ 28 MB de video versionado.
