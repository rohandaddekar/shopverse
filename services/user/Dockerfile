# Build from the REPO ROOT (the service needs packages/*, the lockfile and the catalog):
#   docker build -f services/user/Dockerfile -t shopverse/user-service .

# ─── Stage 1: base ── Node 22 on Alpine Linux (small) + pnpm ────────────────
FROM node:22-alpine AS base
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
ENV TURBO_TELEMETRY_DISABLED=1
WORKDIR /repo

# ─── Stage 2: build ── install, compile, and prepare a standalone folder ────
FROM base AS build

# 1) Dependencies from the lockfile only (cached until the lockfile changes).
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch

# 2) Copy the monorepo and link packages offline.
COPY . .
RUN pnpm install --offline --frozen-lockfile

# 3) Build shared packages, then this service.
RUN pnpm turbo run build --filter=@shopverse/user-service

# 4) Standalone folder with production dependencies only.
RUN pnpm deploy --legacy --filter=@shopverse/user-service --prod /prod/user

# ─── Stage 3: dev ── hot reload with tsx ────────────────────────────────────
FROM build AS dev
WORKDIR /repo/services/user
ENV NODE_ENV=development
EXPOSE 4001
CMD ["node_modules/.bin/tsx", "watch", "src/server.ts"]

# ─── Stage 4: runtime ── small production image (default) ───────────────────
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /prod/user ./
USER node
EXPOSE 4001
CMD ["node", "--enable-source-maps", "dist/server.js"]