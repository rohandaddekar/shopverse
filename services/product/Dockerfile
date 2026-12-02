# Build from the REPO ROOT (the service needs packages/*, the lockfile and the catalog):
#   docker build -f services/product/Dockerfile -t shopverse/product-service .

# ─── Stage 1: base ── Node 22 on Alpine Linux (small) + pnpm ────────────────
FROM node:22-alpine AS base
# corepack comes with Node. It installs the exact pnpm version written in
# "packageManager" in the root package.json (pnpm@10.28.1) → same pnpm everywhere.
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
ENV TURBO_TELEMETRY_DISABLED=1
WORKDIR /repo

# ─── Stage 2: build ── install, compile, and prepare a standalone folder ────
FROM base AS build

# 1) Download every dependency using ONLY the lockfile.
#    Docker caches this layer until these 3 files change,
#    so editing src/ does NOT download packages again.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch

# 2) Copy the monorepo (minus .dockerignore) and link the packages
#    from the store downloaded above (--offline = no network needed).
COPY . .
RUN pnpm install --offline --frozen-lockfile

# 3) Build the shared packages first, then this service (turbo's "^build").
RUN pnpm turbo run build --filter=@shopverse/product-service

# 4) Standalone folder: package.json + dist + production node_modules only
#    (shared packages are copied in, devDependencies are left out).
RUN pnpm deploy --legacy --filter=@shopverse/product-service --prod /prod/product

# ─── Stage 3: dev ── hot reload with tsx (used by docker-compose.override.yml)
FROM build AS dev
WORKDIR /repo/services/product
ENV NODE_ENV=development
EXPOSE 4002
CMD ["node_modules/.bin/tsx", "watch", "src/server.ts"]

# ─── Stage 4: runtime ── small production image (the default, last stage) ───
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /prod/product ./
# Don't run as root: if someone breaks into the app, they get a weak user.
USER node
EXPOSE 4002
# Start node DIRECTLY (not "pnpm start"): node becomes the main process and
# receives Docker's SIGTERM → your graceful shutdown in server.ts runs.
CMD ["node", "--enable-source-maps", "dist/server.js"]