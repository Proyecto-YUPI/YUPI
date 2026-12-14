# syntax=docker/dockerfile:1
# Landing YUPPI: Next.js (exportación estática) + servidor Node mínimo para ./out y /api/send-demo-request.
FROM node:22-bookworm-slim AS build

WORKDIR /app
ENV HUSKY=0 \
    NEXT_TELEMETRY_DISABLED=1

# Valores de compilación públicos (no son secretos). Número de WhatsApp vacío = no se muestra ningún enlace a WhatsApp.
# Dominio definitivo. Debe estar disponible en la COMPILACIÓN (Next lo incorpora al HTML); no basta con pasarlo al ejecutar.
ARG NEXT_PUBLIC_SITE_URL="https://www.yuppi.tecnologia.bo"
ARG NEXT_PUBLIC_WHATSAPP_NUMBER=""
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_WHATSAPP_NUMBER=$NEXT_PUBLIC_WHATSAPP_NUMBER

COPY package.json package-lock.json ./
RUN npm ci

COPY next.config.mjs postcss.config.mjs jsconfig.json ./
COPY public ./public
COPY src ./src
COPY scripts ./scripts

RUN REQUIRE_PUBLIC_CONFIG=1 node scripts/verify-build-env.mjs \
 && npm run build \
 && node scripts/verify-seo.mjs

FROM node:22-bookworm-slim AS production

WORKDIR /app
ENV NODE_ENV=production \
    PORT=4173 \
    YUPI_DATA_DIR=/data

COPY --from=build --chown=node:node /app/out ./out
COPY --chown=node:node server ./server
# El correo adjunta el símbolo del búho; el resto de public/ ya está dentro de out/.
COPY --chown=node:node public/yuppi-symbol.svg ./public/yuppi-symbol.svg

# Volumen persistente de solicitudes (SQLite). Fuera de out/ y public/, solo accesible por el usuario node.
RUN mkdir -p /data && chown node:node /data && chmod 700 /data
VOLUME ["/data"]

USER node
EXPOSE 4173
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||4173)+'/health',{signal:AbortSignal.timeout(3000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "--disable-warning=ExperimentalWarning", "server/production-server.js"]
