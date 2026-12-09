# ============================================================
# VisionExtract-AI — API Node/TS (Express) + SPA Vite estático
# Patrón B: multi-stage deps → build → production
# ============================================================

# ── Stage 1: deps (todas las dependencias para build) ────────
FROM node:22-alpine AS deps

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

# ── Stage 2: build (Vite → dist/ estático + esbuild server.cjs) ─
FROM deps AS build

WORKDIR /app

COPY tsconfig.json vite.config.ts index.html ./
COPY server.ts ./
COPY server/ ./server/
COPY src/ ./src/
COPY assets/ ./assets/

RUN npm run build

# ── Stage 3: production (runtime mínimo, sin devDeps) ────────
FROM node:22-alpine AS production

# init + herramientas de depuración en Dokploy (bash para terminal)
RUN apk add --no-cache dumb-init bash curl

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --from=build /app/dist ./dist

RUN chown -R node:node /app
USER node

EXPOSE 3000
ENV PORT=3000
ENV NODE_ENV=production

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:3000/api/health || exit 1

CMD ["dumb-init", "--", "node", "dist/server.cjs"]
