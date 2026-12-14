# YUPPI en Vercel

**Modelo:** exportación estática de Next.js (`out/`) + una función serverless (`api/send-demo-request.js`) que envía el correo **directamente con Resend**. No hay base de datos, ni Upstash, ni cron.

## Hallazgos (13/12/2026)

- `yuppi.tecnologia.bo` apunta a Vercel; el apex redirige (308) a **`https://www.yuppi.tecnologia.bo`**, que es el dominio primario y el canonical.
- La landing anterior (Vite) ya enviaba correos con Resend a través de `/api/send-demo-request`; el responsable del despliegue lo confirmó. Se reutilizan sus variables.

## Configuración

| Variable | Dónde | Notas |
| --- | --- | --- |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `YUPPI_DEMO_RECIPIENT` | Vercel → Environment Variables (Production y Preview si se quiere probar) | **Ya existen** (las usaba el formulario anterior). Secretas |
| `NEXT_PUBLIC_SITE_URL` | Opcional | Por defecto `https://www.yuppi.tecnologia.bo` (en `next.config.mjs` y en los scripts de verificación). Solo definirla para cambiar de dominio |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Vacía | Hasta tener número autorizado no se muestra ningún enlace a WhatsApp |

`vercel.json` fija el build (`verify-build-env` → `next build` → `rsc-aliases` → `verify-seo`), `out/`, URLs limpias, cabeceras de seguridad/CSP, caché de `/media` y `/_next/static`, `Content-Type: text/vtt` y la inclusión del logotipo en la función. **No** declara crons.

## Comportamiento del formulario

- Valida, comprueba consentimiento y honeypot, aplica un límite por IP (3 cada 10 min; usa la IP real de `X-Forwarded-For`) y envía el correo con Resend (`Idempotency-Key` derivada del contenido: un reintento idéntico no duplica el aviso).
- **Solo confirma recepción si Resend aceptó el correo.** Si Resend falla responde `502`; si faltan variables, `503`. La página muestra un error y **no** afirma que se recibió.
- **No se guardan solicitudes en una base de datos en Vercel** y el aviso de privacidad lo dice así. La alternativa con persistencia (SQLite en volumen Docker) se conserva (`docs/PRODUCTION-READINESS.md`).
- `GET /api/health` informa únicamente si las tres variables de Resend están presentes (`configured`/`missing`), sin valores.
- Limitación conocida: el límite por IP vive en la memoria de cada instancia; es una protección básica complementada por honeypot, validación y consentimiento.

## Videos y subtítulos

Los 8 MP4 horizontales y verticales (≈ 28 MB), las miniaturas y los 8 `.vtt` están en `public/media` y salen en `out/`; Vercel los sirve desde su CDN con solicitudes Range y el tipo correcto. `verify-seo` falla el build si falta alguno.

## Publicación y rollback

1. PR de `feat/commercial-landing-redesign` contra `main`; Vercel genera el *preview*.
2. Comprobar el preview (navegación, videos, subtítulos, SEO) y fusionar a `main` si *Production Branch* es `main` (*Settings → Git*).
3. Verificar `https://www.yuppi.tecnologia.bo`, `GET /api/health` y **una** prueba de envío con datos ficticios, confirmada con quien recibe el correo.
4. **Rollback:** *Deployments →* promover el despliegue anterior («Instant Rollback»). No hay datos que restaurar.
