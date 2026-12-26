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

# ─── Stage 2: prune ── cut the monorepo down to what THIS service needs ─────
# Without it every image installs the whole workspace, incl. React Native.
FROM base AS prune
# Keep in sync with "turbo" in the lockfile.
RUN npm install --global turbo@2.11.13
COPY . .
# Writes out/json (package.json files + a smaller lockfile) and out/full
# (the source of this service and the shared packages it uses).
RUN turbo prune @shopverse/product-service --docker

# ─── Stage 3: build ── install and compile ──────────────────────────────────
FROM base AS build

# 1) Dependencies. This layer depends only on out/json: editing src/, or
#    adding a package to another app, doesn't run the install again.
COPY --from=prune /repo/out/json/ ./
RUN pnpm install --frozen-lockfile

# 2) The source. turbo prune doesn't copy this root file, but every package's
#    tsconfig.json extends it.
COPY tsconfig.base.json ./
COPY --from=prune /repo/out/full/ ./

# 3) Build the shared packages first, then this service (turbo's "^build").
RUN pnpm turbo run build --filter=@shopverse/product-service

# ─── Stage 4: dev ── hot reload with tsx (used by docker-compose.override.yml)
FROM build AS dev
WORKDIR /repo/services/product
ENV NODE_ENV=development
EXPOSE 4002
CMD ["node_modules/.bin/tsx", "watch", "src/server.ts"]

# ─── Stage 5: deploy ── standalone folder for the runtime image ─────────────
# package.json + dist + production node_modules only (shared packages are
# copied in, devDependencies are left out). Its own stage, so the dev image
# doesn't carry a second copy of node_modules.
FROM build AS deploy
RUN pnpm deploy --legacy --filter=@shopverse/product-service --prod /prod/product

# ─── Stage 6: runtime ── small production image (the default, last stage) ───
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deploy /prod/product ./
# Don't run as root: if someone breaks into the app, they get a weak user.
USER node
EXPOSE 4002
# Start node DIRECTLY (not "pnpm start"): node becomes the main process and
# receives Docker's SIGTERM → your graceful shutdown in server.ts runs.
CMD ["node", "--enable-source-maps", "dist/server.js"]
