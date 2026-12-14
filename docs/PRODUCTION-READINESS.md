# YUPPI — Production readiness (V2.3)

> **Actualización 13/12/2026:** `yuppi.tecnologia.bo` ya apunta a **Vercel** (el apex redirige a `https://www.yuppi.tecnologia.bo`, que es el dominio primario y el canonical). La publicación se hace en Vercel con envío directo por Resend (ver [VERCEL.md](VERCEL.md)). Esta guía describe la alternativa Docker/Caddy con persistencia SQLite, que se conserva.

**Estado:** PRODUCTION CANDIDATE · LOCAL VERIFIED · NOT PUBLISHED
**Dominio:** `https://www.yuppi.tecnologia.bo` · **Rama:** `feat/commercial-landing-redesign`
**Decisión:** **NO-GO para publicar hoy; GO técnico condicionado a cerrar los bloqueadores B1–B5** (sección 11).

## 1. Qué se verificó (local, con datos ficticios)

| Área | Evidencia |
| --- | --- |
| Build con dominio | `NEXT_PUBLIC_SITE_URL=https://www.yuppi.tecnologia.bo`; `scripts/verify-seo.mjs` valida el HTML exportado (8 páginas, sitemap de 8 URLs, JSON-LD, hreflang, OG absoluto) y **falla la compilación Docker** si algo no coincide |
| Persistencia | SQLite (`node:sqlite`, sin dependencias nuevas) en el volumen `/data`; guarda **antes** de avisar; id único, fecha, estado, intentos, último error sanitizado, huella anti-duplicados, backoff y recuperación tras reinicio |
| Resend | Éxito, fallo, tiempo agotado y sin configuración probados con mocks y en Docker con credenciales ficticias y el host de Resend redirigido a 127.0.0.1. **No se envió ningún correo real** |
| Reinicio | `docker restart` y `down`/`up` conservan datos y estado; el reintento automático ocurre tras el backoff |
| Almacenamiento caído | Volumen de solo lectura → `/health` 503 y `POST` 503 `storage_unavailable`; la interfaz no afirma recepción |
| Subtítulos | 8 WebVTT en español; sincronización medida contra el audio real (±0,05 s); 3 pruebas automáticas |
| Videos | Los 8 horizontales publicados decodifican idénticos a `entregables-landing-v2.1` y distintos de los originales con «YUPPI»; verticales con PSNR ≥ 43,5 dB frente a v2.1 |
| Pruebas | `npm test`: 29/29 (formulario, persistencia, notificador, IP, servidor estático, subtítulos, simulador anterior) |
| Rendimiento | Lighthouse (Chrome headless local): móvil 100/100/100/100, escritorio 100/100/100/100, `/privacidad` móvil 100/100/100/100 |

## 2. Configuración requerida

### Públicas (se fijan en la COMPILACIÓN; no son secretos)

| Variable | Valor | Notas |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `https://www.yuppi.tecnologia.bo` | Next la incorpora al HTML en `next build`. En Docker es `ARG` con ese valor por defecto y `verify-build-env.mjs` + `verify-seo.mjs` fallan la imagen si falta o no coincide. Pasarla solo al ejecutar **no** cambia el HTML |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | *(vacío)* | Pendiente de número autorizado. Vacío = no se renderiza ningún enlace a WhatsApp. No cambiar el mensaje de «conexión en preparación» hasta que exista la integración |

### Privadas (en ejecución; nunca en build args, HTML ni Git)

| Variable | Uso |
| --- | --- |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `YUPPI_DEMO_RECIPIENT` | Aviso por correo (nombres sin cambios). Sin ellas las solicitudes **se guardan igualmente** y quedan `pending` (motivo `not_configured`) hasta que se configuren |
| `YUPI_DATA_DIR` | Carpeta de la base. En la imagen: `/data` (volumen). No puede estar dentro de `public/` ni `out/` |
| `TRUST_PROXY_HOPS` | Proxies de confianza delante del contenedor. **`1` detrás de Caddy**; `0` si se expone directamente (se ignora `X-Forwarded-For`) |
| `LEADS_GLOBAL_MAX_PER_HOUR` | Tope global de solicitudes por hora (por defecto 120) |

Inspección no destructiva realizada: ninguna de las variables está definida en el entorno local y los `.env*` de los repositorios vecinos no contienen claves de Resend. **No existe configuración autorizada de Resend disponible para esta verificación.**

## 3. Compose y Caddy: hallazgos (solo lectura)

- El README anterior citaba `../inventory-backend/docker-compose.production.yaml`; **ese archivo no existe en este equipo**. No se pudo localizar el compose de producción de la landing.
- `business-agent-platform/deploy/staging/` (compose y Caddy del backend) **no incluye la landing**; su Caddyfile publica un único sitio `{$YUPI_DOMAIN}` hacia el BFF. No se modificó nada.
- Por eso se entrega un compose de laboratorio (`docker-compose.lab.yml`, verificado) y el diff propuesto de abajo, **sin aplicar**.

### Diff propuesto para el compose externo (servicio `yupi`)

```yaml
services:
  yupi:
    build:
      context: ../YUPI                      # ajustar a la ruta real del repositorio de la landing
      args:
        NEXT_PUBLIC_SITE_URL: https://www.yuppi.tecnologia.bo
        NEXT_PUBLIC_WHATSAPP_NUMBER: ""
    image: yupi-landing:${YUPI_LANDING_TAG:?etiqueta inmutable, p. ej. v2.3-a1b2c3d}
    restart: unless-stopped
    expose: ["4173"]
    environment:
      YUPI_DATA_DIR: /data
      TRUST_PROXY_HOPS: "1"
      RESEND_API_KEY: ${RESEND_API_KEY}
      RESEND_FROM_EMAIL: ${RESEND_FROM_EMAIL}
      YUPPI_DEMO_RECIPIENT: ${YUPPI_DEMO_RECIPIENT}
    volumes:
      - yupi_landing_data:/data
    read_only: true
    tmpfs: [/tmp]
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:4173/health',{signal:AbortSignal.timeout(3000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
      interval: 30s
      timeout: 5s
      start_period: 10s
      retries: 3
volumes:
  yupi_landing_data: {}
```

### Bloque Caddy propuesto (no aplicado)

```caddyfile
yuppi.tecnologia.bo {
	redir https://www.yuppi.tecnologia.bo{uri} permanent
}

www.yuppi.tecnologia.bo {
	encode zstd gzip
	header Strict-Transport-Security "max-age=31536000"
	@api path /api/*
	request_body @api { max_size 16KB }
	reverse_proxy yupi:4173
}
```

Caddy **sustituye** `X-Forwarded-For` por la dirección real del visitante cuando no se declaran `trusted_proxies`; por eso `TRUST_PROXY_HOPS=1` es correcto. **Verificarlo en el despliegue real** (ver checklist). Si el dominio `yuppi.tecnologia.bo` ya está asignado al BFF del backend (Caddyfile de staging), hay que decidir la topología (apex para la landing y subdominio para la app, o rutas) antes de publicar: es el bloqueador B2.

## 4. Procedimiento de despliegue (propuesto)

1. En la máquina de despliegue: `git fetch` y `git checkout <SHA aprobado>` del repositorio de la landing.
2. Variables privadas en el almacén de secretos del servidor (no en Git ni en `build.args`).
3. `docker compose build yupi` (la imagen falla si el dominio o el SEO no verifican).
4. `docker compose up -d yupi` y comprobar `docker inspect --format '{{.State.Health.Status}}' <contenedor>` = `healthy` y `curl -s https://www.yuppi.tecnologia.bo/health` → `{"status":"ok","storage":"ok",...}`.
5. Recorrer el checklist posterior al lanzamiento (sección 9).

## 5. Persistencia, retención y administración

- **Datos guardados:** nombre, WhatsApp, rubro y consentimiento (fecha); opcionales: negocio, ciudad, correo, mensaje. Sin IP ni agente de usuario. Los registros del servidor solo contienen ids aleatorios y estados.
- **Archivo:** `/data/leads.sqlite` (+ `-wal`/`-shm`), modo 0600, carpeta 0700, usuario `node`; fuera de `out/` y `public/` (el servidor además rechaza ese directorio y verifica que `out/` no contenga bases). No hay API pública de solicitudes.
- **Reintentos:** 1 min, 5 min, 15 min, 1 h, 6 h; al sexto fallo pasa a `dead`. El `Idempotency-Key` de Resend evita correos duplicados. `/health` informa `pendingNotifications` y `deadNotifications` (solo contadores): **configurar una alerta si `deadNotifications > 0` o `pendingNotifications` no baja**.
- **Anti-duplicados:** huella del contenido; un reintento idéntico devuelve el mismo `id` (`duplicate: true`).
- **Herramienta administrativa** (solo dentro del contenedor):

```bash
docker exec -it <contenedor> node --disable-warning=ExperimentalWarning server/leads-cli.js stats
… list [--status pending|failed|dead|sent] [--limit N] [--full]
… show <id>
… export --out /tmp/leads.csv [--format csv|json]      # 0600; copiar con docker cp y borrar
… notify-pending                                       # reintenta ahora (requiere variables de Resend)
… requeue <id> | requeue --all-dead
… delete <id> | delete-whatsapp <dígitos>              # derecho de supresión
… purge --older-than-days N [--dry-run]
… backup /data/backup-AAAAMMDD.sqlite
```

- **Backup:** diario con `backup` (copia consistente `VACUUM INTO`), copiar fuera del host y **cifrar** el archivo; conservar 30 días *(propuesta, pendiente de aprobación)*.
- **Restauración:** detener el servicio; borrar `/data/leads.sqlite-wal` y `-shm`; copiar la copia como `/data/leads.sqlite`; `chown node:node` y `chmod 600`; iniciar y ejecutar `stats`.
- **Retención propuesta (pendiente de decisión humana/legal):** eliminar con `purge --older-than-days 365` las solicitudes sin continuidad comercial, y atender pedidos de supresión con `delete`/`delete-whatsapp`.
- Exportaciones y copias contienen datos personales: tratarlas como tales y eliminarlas al terminar.

## 6. Rollback

1. `YUPI_LANDING_TAG=<etiqueta anterior> docker compose up -d yupi`. El volumen es independiente de la imagen y el esquema SQLite (`user_version` 1) solo se amplía de forma aditiva, así que una imagen anterior que use la misma base la lee sin cambios. *Nota:* una imagen anterior a V2.3 **no** usa la base ni guarda solicitudes (solo enviaba correo).
2. Si la base se corrompe: restaurar la última copia (sección 5).
3. Si el problema es de contenido o SEO: volver a la imagen previa; no hay migraciones destructivas.

## 7. Prueba de Resend (pendiente de autorización específica)

No se probó un envío real. Procedimiento exacto, con autorización y datos ficticios:

1. Confirmar en Resend que el dominio del remitente está verificado (SPF/DKIM) y que `YUPPI_DEMO_RECIPIENT` es un buzón del equipo.
2. Cargar las tres variables en el servidor (secretos) y reiniciar el servicio.
3. Enviar el formulario con datos ficticios (por ejemplo «Prueba Interna», `+591 70000000`).
4. `docker logs <contenedor> | grep leads` debe mostrar `stored` y `notify … status=sent`; el correo debe llegar con el WhatsApp enlazado.
5. `leads-cli.js show <id>` → `notify_status: sent`. Si falló: `last_error` indica el código (`resend_http_401`/`403`/`422` = credenciales o remitente; `network_error`/`timeout`) y `notify-pending` reintenta.
6. Eliminar la solicitud de prueba con `delete <id>`.

## 8. Estado de privacidad, videos y subtítulos

- **Privacidad:** el aviso (es/en) ya describe guardado, correo, finalidad, conservación y eliminación. **Pendiente de revisión humana y legal:** razón social y domicilio del responsable; correo/canal oficial para derechos; plazo máximo de conservación; base legal aplicable en Bolivia; encargado de tratamiento (Resend) y transferencia internacional. El texto dice que esos datos se publicarán cuando estén definidos; **no se inventó ninguno**.
- **Videos:** 8 grabaciones comerciales corregidas (marca YUPPI, sin pie técnico), con autorización de publicación. Conservan los avisos de WhatsApp simulado, voz sintética, datos ficticios y entorno de demostración. Sin SHA internos ni migraciones; los teléfonos de las grabaciones son ficticios (`+591 700 0000X`).
- **Subtítulos:** WebVTT en español generados con los datos del compositor (transcripciones de las notas de voz sintéticas y rótulos de cada escena); la nota larga de «Inventario por voz» no inventa contenido. Botón CC accesible; apagados por defecto.

## 9. Checklists

**Antes del lanzamiento**
- [ ] B1–B5 cerrados (sección 11) y autorización explícita de publicación.
- [ ] DNS de `yuppi.tecnologia.bo` apuntando al servidor (no modificado aquí).
- [ ] Imagen construida con el SHA aprobado; `healthy`.
- [ ] Prueba de Resend realizada (sección 7).
- [ ] Backup programado y restauración ensayada una vez.
- [ ] Alerta sobre `/health` (`deadNotifications`, `pendingNotifications`, estado 503).
- [ ] Revisión legal del aviso de privacidad.

**Después del lanzamiento**
- [ ] `https://www.yuppi.tecnologia.bo` responde 200 con HTTPS válido; `/en`, 4 páginas de rubro y `/privacidad` 200; ruta inexistente 404.
- [ ] `curl -I` muestra `Strict-Transport-Security` (Caddy) y las cabeceras de seguridad del servidor.
- [ ] Un video se reproduce con seek (206) y con subtítulos.
- [ ] Formulario con datos ficticios → solicitud guardada y correo recibido; eliminarla.
- [ ] Rate limit: la 4.ª solicitud desde la misma IP en 10 min responde 429 (confirma `TRUST_PROXY_HOPS=1`).
- [ ] Canonical, hreflang y sitemap correctos en producción. **No se envió el sitemap a Google ni se tocó Search Console.**

## 10. Seguridad (revisión focalizada)

| Tema | Estado |
| --- | --- |
| Validación de entradas | Tipos, largos y formato de WhatsApp/correo; consentimiento exacto `true`; cuerpo ≤ 8 KB; JSON obligatorio |
| Inyección SQL | Solo sentencias preparadas; prueba con cargas `'); DROP TABLE…` |
| Archivo de base | 0600/0700; fuera de `out/`/`public/`; 404 en `/leads.sqlite`, `/data/…` y recorridos `..` |
| Secretos | Ninguno en el repositorio ni en `out/` (escaneo); no van en `build.args`; el correo no se loguea |
| Spam | Honeypot, límite por IP (3/10 min), tope global por hora, consentimiento obligatorio |
| Proxy | `X-Forwarded-For` solo se usa con `TRUST_PROXY_HOPS ≥ 1` y se toma la entrada que añadió el proxy |
| Cabeceras | `nosniff`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` y CSP (sin recursos externos); HSTS le corresponde a Caddy |
| Errores | Respuestas genéricas; errores de proveedor guardados como códigos acotados |
| Path traversal | Resolución confinada a `out/`; pruebas automáticas |
| Dependencias | El runtime de la imagen **no tiene dependencias npm** (solo módulos de Node); `npm audit --omit=dev`: 0 vulnerabilidades. Sin actualizaciones masivas |
| Contenedor | Usuario `node`, sin privilegios adicionales, sistema de archivos de solo lectura en el compose de laboratorio |

## 11. Bloqueadores reales y decisión

| # | Bloqueador | Tipo |
| --- | --- | --- |
| B1 | Prueba real de Resend sin credenciales ni autorización | Externo |
| B2 | Compose/Caddy de producción de la landing no localizado; posible conflicto del dominio con el BFF del backend | Externo |
| B3 | Revisión legal y datos del responsable del aviso de privacidad (razón social, domicilio, canal oficial, plazo) | Humano/legal |
| B4 | Autorización explícita para publicar la landing | Decisión |
| B5 | Política y operación de backup/alertas (quién revisa solicitudes y `dead`) | Operativo |

**No bloquean:** el número de WhatsApp (el formulario es el CTA y no se muestran enlaces inválidos) ni el correo oficial (solo para derechos del titular, ver B3).

**Decisión: NO-GO hoy.** Lo técnico está verificado en local (SEO, persistencia, recuperación, subtítulos, Docker, rendimiento), pero no puede declararse producción lista mientras existan B1–B5. **GO técnico** cuando se cierren y se ejecute el checklist previo.
