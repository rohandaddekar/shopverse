# Build from the REPO ROOT (the web app imports packages/shared-types):
#   docker build -f apps/web/Dockerfile -t shopverse/web .
#
# Two worlds in one file:
#   build   → Node + pnpm: compile React/TS into plain HTML/JS/CSS files (dist/)
#   runtime → Nginx only: serve those files. No Node in the final image,
#             because a built SPA is just static files.

# ─── Stage 1: base ── Node 22 on Alpine + pnpm (same as the services) ───────
FROM node:22-alpine AS base
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
ENV TURBO_TELEMETRY_DISABLED=1
WORKDIR /repo

# ─── Stage 2: prune ── only the web app and the packages it uses ────────────
FROM base AS prune
# Keep in sync with "turbo" in the lockfile.
RUN npm install --global turbo@2.11.13
COPY . .
RUN turbo prune @shopverse/web --docker

# ─── Stage 3: build ── install and run `vite build` ─────────────────────────
FROM base AS build

# 1) Dependencies (cached until out/json changes, see services/product).
COPY --from=prune /repo/out/json/ ./
RUN pnpm install --frozen-lockfile

# 2) The source. turbo prune doesn't copy tsconfig.base.json.
COPY tsconfig.base.json ./
COPY --from=prune /repo/out/full/ ./

# 3) Shared packages first, then the web app (turbo's "^build").
#    Output: apps/web/dist (index.html + hashed files in assets/).
RUN pnpm turbo run build --filter=@shopverse/web

# ─── Stage 4: runtime ── Nginx serving the static files (default stage) ─────
# Same Nginx version as the gateway.
FROM nginx:1.28-alpine AS runtime

# Our server block replaces the image's default one.
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf

# Only the built files: no source, no node_modules, no Node.
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html

EXPOSE 80
# CMD is inherited: nginx -g "daemon off;" (foreground → receives SIGTERM).
