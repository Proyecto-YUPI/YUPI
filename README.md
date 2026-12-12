# YUPI — landing comercial (v2)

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
| `NEXT_PUBLIC_SITE_URL` | Dominio definitivo sin `/` final. **Sin ella no se emiten** canonical, hreflang, `og:url`, `og:image`, JSON-LD de organización ni `sitemap.xml` (para no publicar URLs incorrectas). |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Número comercial autorizado (solo dígitos con código de país). Vacío = no aparece ningún enlace a WhatsApp. |

En Docker se pasan con `--build-arg`.

### Correo de solicitudes (Resend, sin cambios de contrato)

Variables del servidor: `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `YUPPI_DEMO_RECIPIENT` (ver `.env.example`; los nombres internos no se cambiaron).

`POST /api/send-demo-request` acepta dos formatos:

- **Piloto (nuevo, formulario simplificado):** `name`, `whatsapp`, `industry`, `consent: true`; `business`, `city`, `email`, `message` y `locale` opcionales (se completan en el onboarding). No exige NIT.
- **Anterior (retrocompatible):** `name`, `business`, `email`, `industry`, `message`, todos obligatorios.

Se conservan honeypot (`website`), límite de 3 solicitudes por IP cada 10 min, tope de 8 KB y respuestas 400/405/413/415/429/502/503. El formulario solo muestra éxito si el servidor respondió 200.

## Docker / Caddy

```bash
docker build -t yupi-landing --build-arg NEXT_PUBLIC_SITE_URL=https://tu-dominio .
docker run -p 4173:4173 -e RESEND_API_KEY=… -e RESEND_FROM_EMAIL=… -e YUPPI_DEMO_RECIPIENT=… yupi-landing
```

Puerto 4173, `/health` y la integración con el servicio `yupi` de `../inventory-backend/docker-compose.production.yaml` (Caddy) no cambian. Ese compose no está en este repositorio.

## Medición (privacidad)

`src/lib/analytics.js` emite eventos agregados (`cta_click`, `demo_select`, `demo_play`, `form_start`, `form_submit`, `contact_click`) como `CustomEvent('yupi:analytics')` en `window`. No instala servicios externos ni cookies, y solo acepta propiedades de una lista cerrada (ubicación, destino, caso, idioma, orientación): nunca nombres, teléfonos, correos ni contenido de conversaciones. Para conectar una herramienta (con aprobación) basta escuchar ese evento.

## Recursos audiovisuales

Ver [`docs/media-manifest.md`](docs/media-manifest.md). Las demostraciones son grabaciones de un entorno de pruebas con WhatsApp **simulado**, voz sintética y datos ficticios, y así se rotulan en la página.

## Riesgos y pendientes

1. **Sin persistencia de leads:** cada solicitud llega solo por correo. Si Resend falla o el buzón se pierde, la solicitud se pierde; el formulario lo informa como error. Pendiente decidir una base de datos o un servicio (requiere aprobación).
2. **Dominio y WhatsApp sin definir:** hasta fijar `NEXT_PUBLIC_SITE_URL` no hay canonical, hreflang, Open Graph absoluto ni sitemap; hasta fijar `NEXT_PUBLIC_WHATSAPP_NUMBER` no hay enlaces a WhatsApp.
3. **Videos:** la v2.1 usa copias corregidas (marca YUPI, sin pie técnico) generadas con el compositor local; siguen sin archivo de subtítulos y falta la autorización de publicación.
4. **Aviso de privacidad** redactado sin revisión legal ni correo de contacto oficial.
5. **Integración real de WhatsApp pendiente:** la página no afirma disponibilidad general ni certificaciones.
6. **Páginas por rubro solo en español;** el inglés enlaza únicamente la portada y la privacidad.
7. **Rate limit en memoria:** se reinicia con cada despliegue y depende de `x-forwarded-for` detrás de Caddy.
8. **Peso del repositorio:** ≈ 27 MB de video versionado. Si crece, mover a almacenamiento externo (requiere aprobación).
