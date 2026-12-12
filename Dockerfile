# syntax=docker/dockerfile:1
# Landing YUPI: Next.js (exportación estática) + servidor Node mínimo para ./out y /api/send-demo-request.
FROM node:22-bookworm-slim AS build

WORKDIR /app
ENV HUSKY=0 \
    NEXT_TELEMETRY_DISABLED=1

# Valores de compilación públicos (no son secretos). Vacíos = no se emiten canonical/sitemap ni enlace a WhatsApp.
ARG NEXT_PUBLIC_SITE_URL=""
ARG NEXT_PUBLIC_WHATSAPP_NUMBER=""
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    NEXT_PUBLIC_WHATSAPP_NUMBER=$NEXT_PUBLIC_WHATSAPP_NUMBER

COPY package.json package-lock.json ./
RUN npm ci

COPY next.config.mjs postcss.config.mjs jsconfig.json ./
COPY public ./public
COPY src ./src

RUN npm run build

FROM node:22-bookworm-slim AS production

WORKDIR /app
ENV NODE_ENV=production \
    PORT=4173

COPY --from=build --chown=node:node /app/out ./out
COPY --chown=node:node server ./server
# El correo adjunta el símbolo del búho; el resto de public/ ya está dentro de out/.
COPY --chown=node:node public/yuppi-symbol.svg ./public/yuppi-symbol.svg

USER node
EXPOSE 4173
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||4173)+'/health',{signal:AbortSignal.timeout(3000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server/production-server.js"]
