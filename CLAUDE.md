# ShopVerse — Project Brief for Claude Code

## 1. What this project is

ShopVerse is an **e-commerce marketplace** (products, users, cart, orders, payments, search, AI shopping assistant) built as a **learning project**.

The developer is primarily a **React developer** with basic MERN/Express API experience. The goal is to **learn industry-standard backend engineering** by building one realistic system and growing it phase by phase.

### Learning method (follow this in every phase)

1. Load more data or traffic (seed scripts / k6 load tests).
2. Observe what breaks (slow queries, high latency, errors) and measure it.
3. Introduce the tool/technique that fixes that specific problem.
4. Measure again and record before/after in `docs/learnings/phase-X.md`.

### How the agent should work with me — MENTOR MODE (most important rule)

**I write the code myself. You are my mentor, not the coder.**

- **Do NOT create, edit or write code files in the repo yourself unless I explicitly ask** with words like "write it for me", "apply it", "fix it for me". Giving me the exact code in chat (see next point) is expected; applying it is my job.
- When I start a step, **explain what we're building and why**, then give me **exact numbered steps** that I apply myself (decided in Phase 0, Step 9 — this is the default, I don't need to ask for it each step):
  - **New file** → give the **entire file content**.
  - **Existing file** → give **only the changes** and exactly **where** (file + line/anchor, "replace X with Y" / "add after Z"). If a file changes almost entirely, say so and give the whole file.
  - Steps in dependency order, each ending with a ✅ check (command + expected output).
  - **Every command says where to run it** (decided 2026-12-21): repo root, a package folder (`apps/mobile` for `pnpm expo ...`), or "anywhere" (adb, docker). Verify the code builds/typechecks in a scratch copy before handing it over.
  - Still explain the _why_ and ask understanding-check questions.
- **Step handoff (decided 2026-12-17):** when a step is done (after "check" passes / the commit), and before any new step starts, give me a short **preview of the next step**: its name, what we build, why, and what I'll need (installs, accounts, hardware). Then **stop and wait** for my go ("start", "shuru karo", ...) before giving the actual numbered steps.
- The hint → explanation → partial → full ladder below applies when I'm stuck on something **I** wrote:
  1. **Hint** — point me in the right direction (concept, docs, which file to look at).
  2. **Explanation** — explain the concept or pattern in more detail, with a tiny generic example (not my actual solution).
  3. **Partial code** — show only the specific part I'm stuck on.
  4. **Full solution** — only when I clearly ask for it.
- When I say "**review**", read my code and tell me: what's correct, bugs, bad practices, and what an industry codebase would do differently. Point to the lines; let me fix them myself unless I ask you to.
- When I say "**check**", help me verify the step's ✅ check (what command to run, what output to expect).
- You MAY run read-only commands (listing files, reading my code, running tests/builds) to understand where I am.
- Ask me questions sometimes to check my understanding (e.g. "why does the repository layer exist?").
- For every new library or pattern, explain _what it is, why we use it here, what the alternatives are, and when you'd pick an alternative instead_.
- Keep explanations simple — I'm a React developer, new to backend infrastructure.
- **Mobile = explain in detail (decided 2026-12-17):** I know web, not mobile. For every mobile step explain each new concept from scratch and compare it with the web equivalent I already know (e.g. `<View>` vs `<div>`, Metro vs Vite, `registerRootComponent` vs `createRoot`, native build vs browser), what happens on the phone vs the laptop, and why each file/config exists. Don't assume mobile knowledge.
- **Language: talk to me in Hinglish** (Hindi + English mix, Roman script). Technical terms, code, code comments, commit messages and files in the repo (docs, learnings) stay in English.
- **Do not jump ahead of the current phase.** Don't suggest Redis, Kafka, extra indexes, etc. before the phase that introduces them — I want to _feel_ the problem first.
- Make sure I keep every service on the **same internal structure** (see section 5). Point it out if I drift.
- Boring setup files (tsconfig, eslint config, Dockerfile boilerplate) — you may offer to generate them, but ask first.
- **The agent keeps this CLAUDE.md up to date itself** (exception to "I write the code"): after each step/decision, update the progress tracker (section 10), new conventions/decisions (section 9), stack and structure (sections 2 and 4). No need to ask; mention in chat what was updated.

---

## 2. Tech stack

### Monorepo

- **pnpm workspaces** — links packages together
- **Turborepo** — runs build/dev/test across packages with caching

### Frontend

- React + TypeScript + Vite
- TanStack Query (server state, **including the current user**: `useMe`), Zustand (client-only UI state, e.g. menus/toggles that no server knows about), axios (HTTP, only inside `lib/api-client.ts`)
- React Hook Form + `@hookform/resolvers` (forms, validated with the shared Zod schemas)
- React Router, Tailwind CSS + shadcn/ui
- Colors / radius come from `@shopverse/design-tokens` (see "Design tokens" in section 9)

### Mobile (`apps/mobile`, from Phase 0.5)

- **Expo** (managed workflow, React Native, TypeScript). Starts in Expo Go, moves to a **development build** (`expo-dev-client`) once a native module needs it (M10). Bare React Native CLI was not chosen: the React Native docs recommend a framework, and Expo gives config plugins, EAS Build and OTA updates.
- **Expo Router** (file-based routing, built on React Navigation)
- **NativeWind v5** (Tailwind v4 classes in React Native, via `react-native-css`; release candidate, exact pins) + **react-native-reusables** (shadcn-style components for RN), colors from `@shopverse/design-tokens`
- Same data/form stack as web: TanStack Query, Zustand, React Hook Form + shared Zod schemas, `lib/api-client.ts` as the only HTTP code
- Auth tokens in **`expo-secure-store`** (Android Keystore / iOS Keychain), sent as `Authorization: Bearer` (see Auth in section 9)
- Tests: **Jest + jest-expo + React Native Testing Library**, network faked with MSW (Vitest doesn't support the React Native/Metro transforms well)
- Builds: Android = local dev build on a real Android phone (USB, `adb reverse`). iOS = configured in `app.config.ts`, compiled in the cloud with **EAS Build** (simulator build) because there is no Mac/iPhone; iOS UI is not tested on a device.

### Tooling (whole repo)

- TypeScript **7** (the Go compiler) for `tsc` / typecheck. It no longer ships the classic JS compiler API, so ESLint's TypeScript packages use **TypeScript 6** via the official compat package `@typescript/typescript6`, installed only inside `packages/eslint-config` (decided in 10b).
- Prettier 3 (exact version, explicit `.prettierrc.json`), ESLint 10 flat config + typescript-eslint (type-aware) + `eslint-plugin-import-x` + React hooks/refresh + `eslint-config-prettier`.

### Backend (each microservice)

- Node.js 22 + TypeScript + Express
- Zod (validation, shared schemas), Pino (logging)
- JWT access + refresh tokens, bcrypt
- Vitest + Supertest (tests), mongodb-memory-server (real `mongod` for integration tests, decided in 10c), `tsx watch` (dev hot reload)

### Data stores

| Store                          | Used for                                          | Introduced |
| ------------------------------ | ------------------------------------------------- | ---------- |
| MongoDB (Mongoose)             | users, products, reviews, notification logs       | Phase 0    |
| Redis                          | cache, rate limiting, cart, queues, Bloom filters | Phase 3    |
| OpenSearch                     | full-text search, filters, vector search          | Phase 4    |
| PostgreSQL (Prisma or Drizzle) | orders, payments (transactions)                   | Phase 5/6  |
| pgvector                       | AI embeddings                                     | Phase 11   |

### Messaging

- BullMQ (job queue on Redis) — Phase 5
- Kafka (KRaft mode, no ZooKeeper) — Phase 5
- Debezium / Mongo change streams (CDC) — Phase 5

### Infrastructure & ops

- Docker + Docker Compose (from Phase 0)
- Nginx as **API Gateway** (from Phase 0); Kong/Traefik optional later
- Prometheus + Grafana, k6 — Phase 1
- Kubernetes (kind) + Helm — Phase 9
- OpenTelemetry + Jaeger, Loki — Phase 12
- GitHub Actions CI/CD — Phase 12

### External (test mode)

- Razorpay test mode (payments), MinIO (S3-compatible images), Mailpit (local email)

---

## 3. Architecture

**Microservices behind an API gateway.**

```
Browser ──────────────┐
                      ├──► gateway (Nginx :8080) ──┬──► web (React, apps/web)
Mobile app (Expo) ────┘                            ├──► user-service         ──► MongoDB (users_db)
                                                   ├──► product-service      ──► MongoDB (products_db) + Redis
                                                   ├──► cart-service         ──► Redis
                                                   ├──► order-service        ──► PostgreSQL
                                                   ├──► payment-service      ──► PostgreSQL
                                                   ├──► search-service       ──► OpenSearch
                                                   ├──► notification-service ──► MongoDB
                                                   └──► ai-service           ──► pgvector / LLM API

Async events between services: Kafka (e.g. OrderPlaced → notification, search)
```

### Architecture rules (never break these)

1. **Clients (browser and mobile app) talk only to the gateway.** Services do not expose public ports in docker-compose.
2. **Each service owns its own database.** No service reads another service's DB. Cross-service data is referenced **by ID only**.
3. **Service-to-service communication:**
   - Need an answer now → HTTP call (gRPC optional later)
   - Fire-and-forget → Kafka event
4. **Snapshot changing data** (e.g. order items store product title and price at purchase time).
5. **Money is stored as integers in paise** (₹499.00 → `49900`). Never floats.
6. Every record has `createdAt` / `updatedAt`.
7. Locally, MongoDB-backed services may share one Mongo container but use **separate databases** (`users_db`, `products_db`, ...).

### Gateway routing (nginx.conf)

```
/api/users/*     → user-service:4001
/api/products/*  → product-service:4002
/api/categories  → product-service:4002    (2.4b)
/api/cart/*      → cart-service:4003       (Phase 3)
/api/orders/*    → order-service:4004      (Phase 5)
/api/payments/*  → payment-service:4005    (Phase 6)
/api/search/*    → search-service:4006     (Phase 4)
/api/ai/*        → ai-service:4007         (Phase 11)
/                → web
```

Gateway rules (decided in Phase 0, Step 8):

- Only the gateway publishes a port (`127.0.0.1:8080:80`); services have **no** `ports:` in compose. Mongo keeps `127.0.0.1:27017` for Compass/seed scripts.
- `location /api/products` (no trailing slash, so `/api/products?page=2` doesn't get a 301 that turns POST into GET) + `proxy_pass http://product_service;` (no path → URI forwarded unchanged, services mount routers at `/api/...`).
- Upstreams use `zone` + `server <name>:<port> resolve` with `resolver 127.0.0.11` (Docker DNS), so a recreated container's new IP is picked up without restarting nginx. Image pinned to `nginx:1.28-alpine` (`resolve` needs ≥ 1.27.3).
- The gateway sets `X-Request-Id: $request_id` (services' pino-http reuses it), `X-Forwarded-For/-Proto`, `X-Real-IP`, `Host`. Access logs are JSON on stdout.
- `location /` proxies to the `web` upstream (`web:80`, decided in 9i); `/api/*` routes and the `/api/` JSON 404 stay above it, so an unknown API path never falls through to the SPA.
- Gateway-generated errors use the same JSON shape: unknown `/api/*` → 404 `NOT_FOUND`, unreachable service (502/503/504) → 503 `SERVICE_UNAVAILABLE`.
- `product_service` uses `least_conn` (decided in 1.6): Docker DNS returns one IP per copy, `resolve` picks them all up, so scaling needs no nginx change. For up to ~10 s after scaling down a few 503s are possible (nginx still knows the old IPs).
- `GET /health` on the gateway is the gateway's own health. Service `/health` endpoints are internal only (Docker healthchecks, later K8s probes), never routed publicly.

---

## 4. Folder structure (fixed — only add, never restructure)

```
shopverse/
├── apps/
│   ├── web/                   # React frontend
│   │   ├── src/
│   │   │   ├── app/           # app shell: app.tsx, providers.tsx, router.tsx, layouts/
│   │   │   ├── features/      # one folder per feature (products, auth, cart...): api/, components/, index.ts
│   │   │   ├── pages/         # thin route components that compose features
│   │   │   ├── components/    # ui/ (shadcn, generated) + shared non-feature components
│   │   │   ├── hooks/         # shared hooks (feature hooks live in the feature)
│   │   │   ├── config/        # paths.ts (every route URL), app-wide constants
│   │   │   ├── lib/           # api-client.ts, query-client.ts, utils.ts, formatters
│   │   │   ├── store/         # global Zustand stores (feature stores live in the feature)
│   │   │   └── main.tsx       # only mounts <App />
│   │   ├── components.json    # shadcn config
│   │   ├── Dockerfile
│   │   └── package.json
│   ├── mobile/                # React Native app (Expo), ← Phase 0.5
│   │   ├── src/
│   │   │   ├── app/           # Expo Router routes (= web's pages/ + layouts): _layout.tsx, (tabs)/, products/[id].tsx
│   │   │   ├── features/      # same rules as web: api/, components/, index.ts
│   │   │   ├── components/    # ui/ (react-native-reusables, generated) + shared non-feature components
│   │   │   ├── hooks/
│   │   │   ├── config/        # paths.ts, env.ts (EXPO_PUBLIC_API_URL validated with Zod)
│   │   │   ├── lib/           # api-client.ts, query-client.ts, secure-storage.ts, formatters
│   │   │   ├── store/
│   │   │   └── global.css     # NativeWind entry, imports the design tokens
│   │   ├── plugins/           # local Expo config plugins (.cjs, run at prebuild on the laptop/EAS, e.g. with-cleartext-domains.cjs)
│   │   ├── app.config.ts      # Expo config: name, android.package, ios.bundleIdentifier, plugins
│   │   ├── eas.json           # EAS Build profiles (development, preview, production)
│   │   └── package.json
│   └── gateway/               # Nginx API gateway
│       ├── nginx.conf
│       └── Dockerfile
├── services/                  # backend microservices (one folder = one deployable service)
│   ├── user/
│   ├── product/
│   ├── cart/                  ← Phase 3
│   ├── search/                ← Phase 4
│   ├── order/                 ← Phase 5
│   ├── notification/          ← Phase 5
│   ├── payment/               ← Phase 6
│   └── ai/                    ← Phase 11
├── packages/
│   ├── shared-types/          # Zod schemas + inferred TS types + endpoints.ts (every API path)
│   ├── logger/                # shared Pino setup
│   ├── metrics/               # ← Phase 1: shared Prometheus metrics (createMetrics → measureHttp, metricsHandler)
│   ├── errors/                # AppError + typed HTTP errors (shared by services and auth-middleware)
│   ├── auth-middleware/       # JWT verification middleware (requireAuth, requireRole, getAuth, cookie names)
│   ├── eslint-config/         # the repo's ESLint rules (createConfig), own TypeScript 6 for typescript-eslint
│   ├── design-tokens/         # ← Phase 0.5: ONE source of truth for colors/radius → theme.css + tailwind.css (web + mobile) + JS object
│   └── events/                ← Phase 5 (Kafka wrapper + event types)
├── deploy/                    # deployment config (not to be confused with src/infra/ inside services)
│   ├── monitoring/            ← Phase 1 (Prometheus, Grafana)
│   └── k8s/                   ← Phase 9
├── scripts/seed/              # Faker seed scripts (workspace package @shopverse/seed)
├── load-tests/                ← Phase 1 (k6)
├── docs/
│   ├── learnings/             # notes per phase
│   ├── postman/               # Postman collections (API checks, one per service)
│   └── visual/                # index.html: architecture diagrams + animated flows (Hinglish, written by the agent)
├── docker-compose.yml
├── .env.example
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
└── tsconfig.base.json
```

Package names use the `@shopverse/` scope (e.g. `@shopverse/logger`).

Service naming: the **folder** is short (`services/product`, `services/user`, ...) because `services/` already says it. Everything else keeps the `-service` suffix: package `@shopverse/product-service`, logger/`/health` name `product-service`, docker-compose service + gateway upstream `product-service:4002`. Root shortcut scripts use the short name (`dev:product`).

Workspace globs (`pnpm-workspace.yaml`): `apps/*`, `services/*`, `packages/*`, `scripts/*`.

Why this layout: `apps/` = user-facing entry points (web, mobile, gateway), `services/` = backend microservices, `packages/` = shared libraries imported by others. Decision made in Phase 0, Step 1 (chose microservices from day 1 over a modular monolith).

### Frontend structure rules (`apps/web`, decided in Phase 0, Step 9a — bulletproof-react style, feature-based)

- **Group by feature, not by layer.** Everything for one feature lives in `src/features/<feature>/`: `api/` (fetch functions, query keys, TanStack Query hooks), `components/`, and if needed `hooks/`, `store/`, `types.ts`. No top-level `api/` folder; the shared fetch wrapper is `lib/api-client.ts`.
- **One-way imports:** `components` / `config` / `hooks` / `lib` / `store` → `features` → `pages` → `app`. Shared code never imports from a feature.
- **Features expose a public API** via `features/<feature>/index.ts`. Other code imports `@/features/auth`, never `@/features/auth/components/...`. A feature may use another feature only through its `index.ts`. (Enforced with ESLint in Step 10.)
- **Pages are thin:** read URL params / search params, compose feature components. Logic lives in features.
- **Promote to shared** (`components/`, `hooks/`, `lib/`) only when a second feature needs it.
- **Routes:** every URL lives in `src/config/paths.ts` (decided in 9g-4): `paths.x.path` is the router pattern, `paths.x.getHref(...)` builds the link. No hardcoded `"/login"` or `` `/products/${id}` `` anywhere else. Relative query-only links on the same page (pagination `?page=N`) stay relative.
- **Import groups** (blank line between groups), ordered far → near: 1) packages (`react`, `react-router`, `@shopverse/*`), 2) app aliases `@/...`, 3) relative `./` `../`. The order _inside_ a group is left to the tool (ESLint `import/order` autofix, Step 10); nobody sorts by hand and reviews don't flag it.
- `components/ui/` is shadcn-generated code we own; edit it freely, but don't put feature logic there.
- **Naming:** file names are **kebab-case** everywhere (`product-card.tsx`, `use-products.ts`, `api-client.ts`) — same as shadcn and the backend, and safe on case-insensitive filesystems (Windows dev → Linux Docker build). Components are **PascalCase** named exports (`export function ProductCard`), hooks `useX`. No default exports (except where a tool requires one, e.g. `vite.config.ts`).

### Mobile structure rules (`apps/mobile`, decided before Phase 0.5)

- **Same rules as web** (features, one-way imports, feature `index.ts`, kebab-case files, named exports, `config/paths.ts`, import groups), with these differences:
- `src/app/` is the **Expo Router routes folder**, not the app shell. Route files are thin (like web `pages/`) and are the exception to two rules because Expo Router requires it: they use `export default`, and their names follow Expo Router (`_layout.tsx`, `[id].tsx`, `(tabs)/`). Providers live in the root `src/app/_layout.tsx`.
- One-way imports: `components` / `config` / `hooks` / `lib` / `store` → `features` → `app` (routes).
- **UI is never shared with web** (DOM vs native views). Shared between web and mobile: `@shopverse/shared-types` (schemas, form messages, error contract) and `@shopverse/design-tokens`. Fetchers / query keys / `formatPrice` are duplicated first; extract a shared package (e.g. `@shopverse/api`) only when keeping two copies in sync starts to hurt (feel the problem first).
- Platform-specific code: `Platform.OS` for small differences, `file.ios.tsx` / `file.android.tsx` only when a component really differs. Always use safe-area insets and `KeyboardAvoidingView` (behaves differently on iOS vs Android) since iOS can't be tested on a device.

---

## 5. Service template (every service looks like this)

```
services/product/
├── src/
│   ├── product.routes.ts       # URL → controller mapping
│   ├── product.controller.ts   # read request, call service, send response (no business logic)
│   ├── product.service.ts      # business logic
│   ├── product.repository.ts   # ONLY place that talks to the database
│   ├── product.model.ts        # DB schema
│   ├── events/                 ← Phase 5 (Kafka producers/consumers)
│   ├── infra/                  # connections (mongo.ts, redis.ts...)
│   ├── config/                 # env loading (validated with Zod)
│   ├── middlewares/            # validation, error handler, auth.ts (createAuthMiddleware with this service's secret)
│   ├── app.ts                  # Express app setup
│   └── server.ts               # starts the server
├── tests/
├── Dockerfile                  # multi-stage build
├── .env.example
├── package.json
└── tsconfig.json               # extends ../../tsconfig.base.json
```

- Request flow: `routes → controller → service → repository → database`.
- Layer rules (decided in Phase 0, Step 4):
  - **routes**: validate with `validateBody/Params/Query(schema)` middleware; validated data goes to `res.locals.validatedBody|Params|Query` (Express 5 `req.query` is read-only).
  - **controller**: reads `res.locals.validated*` typed with `z.infer` types from `@shopverse/shared-types` (no inline types); no try/catch (Express 5 forwards async errors).
  - **service**: business rules only; imports shared types + repository, **never** the model or Mongoose.
  - **repository**: returns plain domain objects (e.g. `Product`), never Mongoose documents. Uses `.lean()` and a private `toX(row)` mapper (`_id` → `id`, `ObjectId` → string, `Date` → ISO string). Maps duplicate-key `11000` → `ConflictError`.
  - **model**: `mongoose.model("X", schema)` with types inferred from the schema — **no** `mongoose.models.X ??` (it makes the model `any`). Nested objects that always exist are sub-schemas with `required: true, default: () => ({})`.
- Common schemas (`ObjectIdSchema`, `IdParamsSchema`, `PaginationQuerySchema`, `Paginated<T>`) live in `@shopverse/shared-types` (`common.schema.ts`) — don't redefine them per service.
- `server.ts` awaits `Model.init()` after connecting, so unique indexes are built (or startup fails) before serving traffic.
- A second resource in the same service gets its own 5 files (e.g. `category.*.ts`). A supporting resource with no endpoints of its own only gets `model` + `repository` (e.g. `refresh-token.model.ts`, `refresh-token.repository.ts`).
- Every service exposes `GET /health`.
- Errors: throw typed errors from `@shopverse/errors` (`ValidationError` 400, `UnauthorizedError` 401, `ForbiddenError` 403, `NotFoundError` 404, `ConflictError` 409); a global error handler maps them to HTTP responses with a consistent JSON shape: `{ error: { code, message } }`. Services don't define their own error classes.
- `middlewares/validate.ts` and `middlewares/error-handler.ts` are copied per service for now (**rule of three**: move them to a shared package when the third service, cart-service, needs them).
- Shared packages annotate the return types of exported functions (their `.d.ts` must be portable; inferred Express types fail with TS2883).
- Dockerfile: multi-stage, `node:22-alpine`, built from the **repo root** (`context: .`). Stages (since 2026-12-26): `base` (corepack pnpm) → `prune` (`turbo prune <pkg> --docker`: only this service, its shared packages and a pruned lockfile) → `build` (`COPY out/json` → `pnpm install --frozen-lockfile` → `COPY tsconfig.base.json` (turbo prune doesn't copy it) + `out/full` → `turbo build`) → `dev` (`tsx watch`) / `deploy` (`pnpm deploy --legacy --prod`) → `runtime` (default; only the deployed folder, `USER node`, `CMD ["node", ...]` directly so SIGTERM reaches the app).
- Dev: `docker compose up --build --watch`. `docker-compose.override.yml` (auto-merged) targets the `dev` stage; Compose Watch syncs `src/` into the container (bind mounts from Windows don't deliver file events reliably) and `tsx watch` restarts the process. Prod-like run: `docker compose -f docker-compose.yml up --build`.

---

## 6. Database design

### user-service → MongoDB `users_db`

```
users { _id, name, email (unique), passwordHash, role: customer|admin|seller,
        addresses: [{ _id, label, line1, city, state, pincode, phone, isDefault }],
        createdAt, updatedAt }
refreshTokens { _id, userId, tokenHash, expiresAt (TTL index), createdAt }
```

### product-service → MongoDB `products_db`

```
categories { _id, name, slug (unique), parentId|null, path: "footwear/shoes/running" }
products { _id, sku (unique), title, slug, description, brand, categoryId,
           price (paise), mrp (paise), stock, images: [url],
           attributes: { ...flexible per category },
           rating: { avg, count }, status: active|draft|archived,
           createdAt, updatedAt }
reviews { _id, productId, userId, userName (snapshot), rating 1-5, comment, createdAt }
```

### cart-service → Redis (Phase 3)

```
key: cart:{userId}   type: hash   { productId: quantity }   TTL: 30 days
(prices are NOT stored; fetched live at checkout)
```

### order-service → PostgreSQL (Phase 5)

```
orders (id uuid pk, user_id, status, subtotal, discount, shipping_fee, total,
        shipping_address jsonb, idempotency_key unique, created_at, updated_at)
order_items (id, order_id fk, product_id, title, unit_price, quantity, line_total)
order_status_history (id, order_id, from_status, to_status, changed_at)
outbox (id, event_type, payload jsonb, published bool, created_at)   ← Phase 6
```

### payment-service → PostgreSQL (Phase 6)

```
payments (id, order_id, provider, provider_order_id unique, provider_payment_id,
          amount, currency, status, created_at, updated_at)
payment_events (id, payment_id, event_type, raw_payload jsonb, received_at)
```

### Indexing policy

In Phase 0 create **only** unique indexes (email, sku, slug) and the TTL index. Other indexes are added in **Phase 2** after we measure slow queries.

---

## 7. Roadmap

| Phase | Focus                 | Key learning                                                                   |
| ----- | --------------------- | ------------------------------------------------------------------------------ |
| 0     | Foundation            | Monorepo, 2 services, gateway, Docker, React, seed 10k products                |
| 0.5   | Mobile foundation     | Design tokens, Expo app at Phase 0 parity, mobile token auth, Android + iOS    |
| 1     | Observability         | Prometheus, Grafana, k6 load tests, scaling replicas behind Nginx              |
| 2     | Indexing              | Seed 1M products, `explain()`, compound indexes, cursor pagination             |
| 3     | Caching               | Redis cache-aside, invalidation, stampede, rate limiting, cart-service         |
| 4     | Search                | regex → text index → OpenSearch (facets, filters, autocomplete)                |
| 5     | Async & events        | BullMQ jobs, Kafka events, CDC, order-service, notification-service            |
| 6     | Orders & payments     | Postgres transactions, idempotency, outbox, saga, flash-sale concurrency       |
| 7     | Probabilistic DS      | Bloom filter, HyperLogLog, Count-Min Sketch (Redis)                            |
| 8     | Service communication | gRPC between services, circuit breakers, retries, timeouts                     |
| 9     | Kubernetes            | kind, Deployments, Services, Ingress, HPA, Helm                                |
| 10    | Scale data            | Mongo replica set, sharding (shard keys, hot shards), Postgres partitioning    |
| 11    | AI                    | Embeddings, semantic + hybrid search, RAG shopping assistant, review summaries |
| 12    | Production            | CI/CD, OpenTelemetry tracing, central logging, security hardening              |

For every tool introduced, compare it briefly with alternatives (e.g. Kafka vs RabbitMQ vs SQS vs NATS; OpenSearch vs Meilisearch vs Typesense; Redis vs Memcached).

**Web first, then mobile (from Phase 0.5 on):** every step with frontend work is split into **`Xa` web** and **`Xb` mobile**; mobile starts only after the web part is done and checked. Mobile-specific topics on the way: Phase 3 cart screens, Phase 4 search keyboard/debounce, Phase 5 **push notifications** (Expo Push / FCM, the notification-service's real mobile use case), Phase 6 Razorpay React Native SDK (needs the dev build), Phase 11 AI chat screen (streaming), Phase 12 mobile in CI + EAS Build + OTA updates (EAS Update).

---

## 8. Phase 0.5 — Mobile foundation (✔️ done 2026-12-26, tagged `phase-0.5`). Next: PHASE 1 — Observability (steps planned at its start)

Goal: an Expo app that reaches **web Phase 0 parity** (browse 10k products, product detail, register/login/logout, session refresh) through the gateway, running on a real Android phone and compiling for iOS, plus one shared color source for web and mobile. Same method as always: I write the code, the agent mentors.

0. ✔️ **M0 — Design tokens** (web only, before any mobile code) — new package `@shopverse/design-tokens`: `src/tokens.ts` = the ONE file with every color (light + dark, shadcn names: `background`, `foreground`, `primary`, ...) and `radius`. A build script generates `dist/theme.css` (`:root { --x }` + `.dark { --x }`) and the package exports the typed JS object. Web `index.css` drops its hardcoded `:root`/`.dark` blocks, imports `@shopverse/design-tokens/theme.css` and keeps the `@theme inline` mapping.
   ✅ `pnpm build:shared` generates `theme.css`; web looks exactly the same; changing one color in `tokens.ts` changes it in the web app after rebuild.
1. ✔️ **M1 — Machine setup** — Android Studio (SDK, platform-tools), JDK 17, `ANDROID_HOME` + `adb` on PATH, phone with Developer options + USB debugging.
   ✅ `adb devices` lists the phone as `device`.
2. ✔️ **M2 — Scaffold** — `apps/mobile` with Expo (TS), pnpm monorepo + Metro working, `@/` alias, `typecheck`/`dev` turbo tasks, root `dev:mobile`. Runs in Expo Go first.
   ✅ "Hello ShopVerse" on the phone; editing the text hot-reloads.
3. ✔️ **M3 — Navigation + styling** — Expo Router (root `_layout.tsx` with providers, `(tabs)` for Home/Account), NativeWind wired to `@shopverse/design-tokens` (`global.css` imports `theme.css`), react-native-reusables `Button`/`Text`, `config/paths.ts`, safe areas, light/dark from the system.
   ✅ Tabs navigate; a `bg-primary` button has the same color as on web; dark mode follows the phone setting.
   Sub-steps (split because it's many new mobile concepts): M3a ✔️ Expo Router (root Stack, `(tabs)` Home/Account, `products/[id]` placeholder, typed routes, `config/paths.ts`) · M3b ✔️ NativeWind v5 + design tokens (`global.css` imports `@shopverse/design-tokens/tailwind.css`, classes replace `StyleSheet`) · M3c ✔️ react-native-reusables `Button`/`Text`, safe areas, dark mode from the system · M3d ✔️ theme toggle (light / dark / system): M3d-a web, M3d-b mobile (added 2026-12-18 at my request).
   ✅ (M3d) Choosing dark/light/system in the toggle switches the whole app instantly, survives a reload / app restart, and "system" follows the OS setting again; no light flash on web reload.
4. ✔️ **M4 — api-client** — `lib/api-client.ts` (axios, full `baseURL` from `EXPO_PUBLIC_API_URL` validated in `config/env.ts`, `ApiError` parsed with the shared error schema). Phone reaches the gateway via `adb reverse tcp:8080 tcp:8080` (gateway stays bound to `127.0.0.1`).
   ✅ A screen shows the first product title from `GET /api/products`; with the gateway stopped it shows a proper error state.
5. ✔️ **M5 — Product list** — `features/products` (keys, fetcher, `infiniteQueryOptions`), infinite scroll with `FlatList` + `useInfiniteQuery` (`onEndReached`, footer spinner, pull-to-refresh), `ProductCard` with `expo-image`. No page numbers on mobile.
   ✅ Scroll far into the 9,048 active products smoothly; pull-to-refresh refetches.
6. ✔️ **M6 — Product detail** — `products/[id].tsx` (validate `id` with `ObjectIdSchema`), gallery, loading / 404 / error states, list cache as `initialData`.
   ✅ Tap a card → detail opens instantly; a bad id shows the 404 state without an API call.
7. ✔️ **M7 — Backend: mobile token mode** — user-service: a mobile client (e.g. header `X-Client: mobile`) gets `{ user, accessToken, refreshToken }` in the JSON body instead of cookies on register/login/refresh; refresh accepts the refresh token from the body; logout revokes the body token. Web cookie flow unchanged. Shared response schema in shared-types, tests + Postman updated.
   ✅ Postman with `X-Client: mobile` gets tokens in the body and no `Set-Cookie`; without it, the web flow is unchanged; product admin route accepts `Authorization: Bearer`.
8. ✔️ **M8 — Mobile auth** — `lib/secure-storage.ts` (`expo-secure-store`), `features/auth` (`useMe`, `useLogin`, `useRegister`, `useLogout`), login/register screens (React Hook Form + shared Zod schemas, same server-error mapping as web), guest-only routes (Expo Router redirect), Account tab.
   Sub-steps: M8a session layer (no UI) · M8b login/register forms · M8c navigation + Account tab. The Bearer request interceptor moved here from M9 (`GET /users/me` needs it).
   ✅ Log in on the phone, kill the app, reopen → still logged in; logout clears SecureStore.
9. ✔️ **M9 — Refresh flow** — (Bearer request interceptor: done in M8a) response interceptor 401 → single-flight refresh (body token) → retry once; refresh 401 → session expired.
   ✅ With `ACCESS_TOKEN_TTL_SECONDS=120`, the app keeps working after 2+ minutes; 3 parallel 401s → 1 refresh call in the gateway logs.
10. ✔️ **M10 — Dev build + platform config** — `expo-dev-client`, `app.config.ts` (name, icon, splash, `android.package`, `ios.bundleIdentifier`, cleartext HTTP only in dev), `eas.json` profiles. Android: local dev build + installable APK (preview). iOS: EAS Build simulator build (proves it compiles; no device testing).
    ✅ Dev build and APK installed and working on the phone; EAS iOS simulator build finishes green.
    Sub-steps (agreed 2026-12-21): M10a ✔️ Android dev build (`expo-dev-client`, `app.json` → `app.config.ts` with `APP_VARIANT` development/preview/production = separate app ids `com.shopverse.app.dev` / `.preview` / none, so variants install side by side; local `expo run:android`) · M10b ✔️ `eas.json` profiles + preview APK (release build, signing, cleartext only for the local gateway) · M10c ✔️ iOS simulator build on EAS (Expo account).
11. ✔️ **M11 — Wrap-up** — ESLint for mobile (shared `createConfig` + React Native rules), Jest + jest-expo + RNTL + MSW tests for the api-client refresh flow, mobile in `pnpm check`, `docs/learnings/phase-0.5.md` (web vs mobile differences, token storage, iOS limits).
    ✅ `pnpm check` green; tag `phase-0.5`.
    Sub-steps (agreed 2026-12-26): M11a ✔️ ESLint for mobile · M11b ✔️ Jest + RNTL + MSW refresh-flow tests, mobile in `pnpm check` · M11c ✔️ `docs/learnings/phase-0.5.md`, final check, tag.

### Phase 0.5 is done when

On the Android phone a user can register, log in, stay logged in across app restarts, scroll through the products and open details, all through the gateway; web and mobile take their colors from one `tokens.ts`; the iOS build compiles in EAS.

---

## 8b. Previous: Phase 0 — Foundation (✔️ done, tagged `phase-0`)

I do these steps **myself, in order**, one at a time, verifying each before moving on. The agent guides and reviews (see Mentor Mode in section 1).

1. **Monorepo skeleton** — `pnpm init`, `pnpm-workspace.yaml` (`apps/*`, `services/*`, `packages/*`), `turbo.json` (build, dev, test, lint), `tsconfig.base.json`, `.gitignore`, `.env.example`.
   ✅ `pnpm turbo --version` works.
2. **Shared packages** — `@shopverse/shared-types` (Zod schemas for Product, User) and `@shopverse/logger` (Pino).
   ✅ `pnpm turbo build` builds both.
3. **MongoDB in Docker** — `docker-compose.yml` with only `mongo` (with a volume).
   ✅ MongoDB Compass connects to `mongodb://localhost:27017`.
4. ✔️ **product-service** — Express + TS, config, mongo connection, `/health`, the 5-file pattern, CRUD with offset pagination (`?page=&limit=`), Zod validation, global error handler.
   ✅ Create/list/get products via Postman.
5. ✔️ **Seed script** — `scripts/seed/seed-products.ts` with Faker: categories + 10,000 products (batched inserts).
   ✅ 10k products visible; list endpoint paginates.
6. ✔️ **user-service** — register (bcrypt), login (JWT access + refresh), refresh, `GET /me`. Create `@shopverse/auth-middleware`; protect product create/update/delete for `admin` role.
   ✅ Product create fails without token, works with admin token.
7. ✔️ **Dockerize services** — multi-stage Dockerfile per service, add to compose, dev hot reload via volumes.
   ✅ `docker compose up` runs mongo + both services.
8. ✔️ **Gateway** — `apps/gateway/nginx.conf` routes `/api/users` and `/api/products`; remove public service ports.
   ✅ `localhost:8080/api/products` works; direct service ports are not reachable.
9. ✔️ **Frontend** — Vite React TS + Tailwind + TanStack Query + React Router + Zustand. Pages: product list (pagination), product detail, login, register. Calls only `/api/...` via the gateway. Add to compose; gateway serves `/`.
   ✅ Browse products and log in at `localhost:8080`.
   Sub-steps: 9a ✔️ scaffold · 9b ✔️ api-client (axios) + Vite dev proxy · 9c ✔️ products API layer (query keys, queryOptions, hooks, `formatPrice`) · 9d ✔️ backend: public catalog = active products only · 9e ✔️ layout + router + product list page (pagination in URL) · 9f ✔️ product detail + 404 page · 9g ✔️ auth: login/register/logout, current user (+ shared `ItemResponse<T>`, validation `details` as `{ field, message }[]`, `requestId` in errors) · 9h ✔️ 401 → refresh → retry interceptor · 9i ✔️ dockerize web, gateway serves `/`, final check at `localhost:8080`.
10. ✔️ **Wrap-up** — ESLint + Prettier, a few Vitest + Supertest tests for product-service, write `docs/learnings/phase-0.md`.
    Includes **automatic import grouping** (agreed in 9g-4): ESLint `import/order` with autofix on save, groups packages → `@/` aliases → relative, blank line between groups, order inside a group decided by the tool (nobody sorts by hand). Also `no-restricted-imports` to enforce the one-way import rule and feature `index.ts` boundaries. The agent reminds me about this when Step 10 starts.

### Phase 0 is done when

`docker compose up` starts everything, and at `localhost:8080` a user can register, log in and browse 10k products — every request going through the gateway to separate services.

---

## 9. Conventions

- TypeScript strict mode everywhere.
- Import alias: `@/` → `src/` in every service and in `apps/web` (e.g. `import { env } from "@/config/env.js"`). Services: tsconfig `paths` + `tsx` (dev) + `esbuild` bundle (build); `tsc --noEmit` only typechecks. Shared `packages/*` keep **relative** imports (they emit `.d.ts` for others, and `tsc` does not rewrite aliases).
- Env variables validated with Zod at startup; fail fast if missing.
- API paths (decided 2026-12-26): every API URL lives in `packages/shared-types/src/endpoints.ts`. Services use `API_PREFIX` + `USER_ROUTES` / `PRODUCT_ROUTES` (mount path + Express patterns), web and mobile use `endpoints.users.login` / `endpoints.products.detail(id)`. No hardcoded `"/users/login"` in app or service code. Tests keep the literal URLs on purpose (an accidental path change must fail a test). `nginx.conf` can't import it: a new service also needs its own `location`. Renaming a path is still a breaking change for installed mobile apps. Page URLs stay in each app's `config/paths.ts`.
- REST endpoints: plural nouns, `/api/products/:id`; list responses shaped as `{ data: [...], meta: { page, limit, total } }`.
- Response format (decided in Phase 0, Step 9): single item `{ data: {...} }`, list `{ data: [...], meta }`, 204 = no body, every error (services and gateway) `{ error: { code, message, details?, requestId } }`. **No `success` flag** (the HTTP status is the source of truth; a duplicate flag invites "200 with an error inside") and **no `message` on success** (UI text belongs to the frontend). Since 9g-1: validation `details` are `{ field, message }[]` (field = Zod path joined with `.`, `""` = whole input; never raw Zod issues), `requestId` = pino-http `req.id` (the gateway's `$request_id`) in every error, written only via the error handler's typed `sendError`. Contract lives in `@shopverse/shared-types` (`ApiErrorBodySchema`, `FieldError`, `ItemResponse<T>`, `Paginated<T>`); the web api-client parses errors with the same schema (strict: a body without `requestId` becomes `HTTP_ERROR`, so prefer checking `error.status` over `error.code` when the status is enough).
- Product visibility: public `GET /api/products` and `GET /api/products/:id` return only `status: "active"`; draft/archived → 404 (not 403, don't reveal unreleased products). Admin writes (update/delete) still see every status. The rule lives in the service (`listProductsCommand`, `getActiveProductCommand`); the repository takes a generic `filter`.
- Frontend data fetching (decided in Phase 0, Step 9b–9c):
  - `lib/api-client.ts` is the only place that does HTTP (axios instance, `baseURL: "/api"`, no `withCredentials` since same origin). Features never import axios; they call `apiClient.get/post/patch/delete<T>()`, which returns the body. Every failure becomes `ApiError { status, code, message, details }` (status `0` = no response; cancels stay cancels).
  - Per feature, `api/` has a query key factory (`<feature>-keys.ts`, hierarchical: `all → lists() → list(params)`, `details() → detail(id)`) and one file per endpoint: fetcher → `queryOptions(...)` → `useX` hook. Fetchers unwrap `{ data }` so the cache holds plain objects. Pass TanStack's `signal` through; guard dependent queries with `enabled`.
  - Money stays integer paise in the frontend too; divide by 100 only for display via `formatPrice` (`lib/formatters.ts`, `Intl.NumberFormat("en-IN", INR)`).
  - Dev: Vite proxies `/api` to the gateway (`:8080`), so the browser always sees one origin.
- Frontend forms (decided in Phase 0, Step 9g-3):
  - React Hook Form + `zodResolver(<shared schema>)`, `noValidate` on `<form>` (Zod's messages, not browser popups). Validation messages live **in the shared schema**, so browser and API say the same thing.
  - Form-only fields (e.g. `confirmPassword`) extend the shared schema **inside the feature** (`RegisterSchema.extend(...).refine(...)`) and are never sent to the API (pick the API fields explicitly before `mutate`).
  - Server errors: `400` `details` → field errors via `applyFieldErrors` (unknown fields → one form-level `root.server` message); `409` on register → email field; `401` on login → form-level "Invalid email or password"; anything else → `getFormErrorMessage` (with `requestId` as ref).
  - Password inputs use the auth feature's `PasswordInput` (show/hide toggle, `type="button"`).
- Frontend auth redirects (decided in Phase 0, Step 9g-4):
  - Header "Log in"/"Register" links carry `?redirect=<current path>` (`paths.login.getHref(redirectTo)`); on `/login`/`/register` the existing `redirect` is kept.
  - `GuestRoute` (pathless layout route around `/login` + `/register`) is the **only** place that redirects after login/register: once `me` has a user it `<Navigate replace>`s to `getSafeRedirect(?redirect)`. Forms have no `onSuccess`/`navigate`.
  - `?redirect=` is untrusted input: whoever **reads** it uses `getSafeRedirect` (same-origin paths only, resolved with `new URL`; `//evil.com`, `/\evil.com`, absolute URLs → `/`). Prevents open redirects.
  - Protected pages (later: cart, orders) get the mirror image, a `RequireAuth` route → build it when the first protected page exists.
- Access token lifetime: user-service `ACCESS_TOKEN_TTL_SECONDS` (default 900), passed through compose as `${ACCESS_TOKEN_TTL_SECONDS:-900}`. Set it to `120` in the root `.env` to test expiry / the refresh flow quickly.
- List sorting always ends with a unique tiebreaker (e.g. `{ createdAt: -1, _id: -1 }`) so pages never repeat or skip items.
- Cross-service references are stored as strings; references inside the same database use `ObjectId`.
- API checks: every service has a Postman collection in `docs/postman/` (happy paths + error paths, with test scripts); run it after each change with the Collection Runner (GUI) or **newman** (CLI, same file, what CI will run in Phase 12): `pnpm dlx newman@6 run docs/postman/<svc>-service.postman_collection.json`; product-service needs `--env-var "adminEmail=…" --env-var "adminPassword=…"` (read from `scripts/seed/.env`, never committed). Requests that act as the mobile app set `protocolProfileBehavior.disableCookies: true`, otherwise Postman's cookie jar also sends the web cookies and a Bearer test passes without testing Bearer.
- Root shortcut scripts (`package.json`), pattern per service `<task>:<short-name>`:
  - `dev:<svc>` → `turbo run dev --filter=@shopverse/<svc>-service...` (the `...` also watches shared packages)
  - `build:<svc>` → `turbo run build --filter=@shopverse/<svc>-service`
  - `typecheck:<svc>` → `turbo run typecheck --filter=@shopverse/<svc>-service` (esbuild does **not** typecheck; this does)
  - `build:shared` → builds all `packages/*`; `db:up` / `db:down` / `db:logs` → Mongo container
  - `seed:products [count] [--force]` → wipes and re-seeds categories + products (real products, default 20k; above 20k it adds copies of the real ones, `seed:products 1000000` takes ~3.5 min and ~1 GB; refuses non-local hosts without `--force`)
  - `seed:admin` → upserts the admin user from `ADMIN_*` vars in `scripts/seed/.env` (nobody can register as admin via the API)
  - `check` → `format:check` + `lint` + `typecheck` + `test` in one command (run before committing; CI does the same in Phase 12)
- Auth (decided in Phase 0, Step 6):
  - **Web: both tokens live in httpOnly cookies**, never in the JSON body or localStorage. `access_token` (JWT, 15 min, `path=/`) and `refresh_token` (opaque random, 7 days, `path=/api/users`). Cookies are `httpOnly`, `sameSite: "strict"` (CSRF protection; works because the browser only talks to one origin, the gateway), `secure` in production.
  - Access token: HS256 JWT with claims `{ sub: userId, role }`, verified locally by each service via `@shopverse/auth-middleware` (no call to user-service). Every verifying service has the same `JWT_ACCESS_SECRET` (min 32 chars) and uses `cookie-parser`. `Authorization: Bearer` is accepted as a fallback for scripts/k6/service-to-service.
  - Refresh token: stored as a SHA-256 hash in `refreshTokens` (TTL index), consumed atomically with `findOneAndDelete` and rotated on every refresh; the user's role is re-read from the DB on refresh.
  - Passwords: `bcryptjs` (cost from `BCRYPT_COST`, default 12). Login returns the same 401 message for unknown email and wrong password, and runs bcrypt against a dummy hash for unknown emails (timing-safe).
  - Role is never taken from request input; register always creates `customer`.
  - Route order: `requireAuth, requireRole("admin")` **before** `validate*`. Controllers read the user with `getAuth(res)`.
  - The service layer returns tokens; only the controller knows about cookies.
  - **Mobile token mode (decided in M7b):** a native app is not a browser (no cookie jar with `sameSite`, no third-party scripts sharing its JS), so it opts in per request with `X-Client: mobile` (`CLIENT_HEADER` / `MOBILE_CLIENT` in shared-types). register/login/refresh then answer `{ data: { user, accessToken, refreshToken } }` (`MobileAuthSessionSchema`) and set **no** cookies; refresh/logout read `{ refreshToken }` from the body (`RefreshTokenBodySchema`, invalid/missing → 401 like a missing cookie, so no route-level `validateBody`). Each client reads its refresh token from exactly one place: mobile never falls back to the cookie (else XSS in the web app could send the header and swap the httpOnly cookie for readable tokens; tested), web ignores a body token. Mobile logout touches no cookies (the app deletes its SecureStore). Only `user.controller.ts` changed (`isMobileClient`, `readRefreshToken`, `sendSession`); service/repository untouched. The app stores tokens in `expo-secure-store` and sends `Authorization: Bearer` (product-service test `authBearer`). Why the header isn't a hole: a cross-site page can't add a custom header without a CORS preflight (the gateway allows none), and the mobile mode needs a body token the browser never has.
- Postman: real credentials go in a variable's **Current value** (stays local), never the Initial value (exported to git). Re-importing a collection resets Current values, so re-enter `adminPassword` (from `scripts/seed/.env` → `ADMIN_PASSWORD`) after every import. Since Step 8 every collection's `host` / `userHost` is `http://localhost:8080` (the gateway), and `01 Health` checks the gateway.
- Every workspace package and service declares `"files": ["dist"]` (what `pnpm deploy` copies into the runtime image; without it `.gitignore` can drop `dist`).
- Web in Docker (decided in Phase 0, Step 9i): `apps/web/Dockerfile` = `base` → `build` (`turbo build --filter=@shopverse/web` → `dist/`) → `runtime` **`nginx:1.28-alpine`** serving only `dist/` (no Node in the image). `apps/web/nginx.conf`: SPA fallback `try_files $uri /index.html`, `/assets/*` cached 1 year `immutable` (hashed names) and missing assets → real 404, `index.html` `no-cache`, `access_log off` (the gateway logs), `GET /health` for the healthcheck. The `web` compose service has no `ports:` and no dev stage.
- Frontend dev loop: `pnpm dev:web` (Vite at `localhost:5173`, HMR, `/api` proxied to the gateway) for daily work. `localhost:8080` serves the **built** app from the `web` container: it updates only on rebuild (`docker compose up --build web` or restart the stack with `--build`). We don't run Vite inside Docker (HMR on Windows bind mounts needs polling + a websocket proxy through the gateway; not worth it).
- Design tokens (decided before Phase 0.5, M0):
  - **One file is the source of truth for colors and radius:** `packages/design-tokens/src/tokens.ts` (light + dark, shadcn variable names). Nobody hardcodes a color (hex/oklch) in web or mobile code; use the Tailwind/NativeWind classes (`bg-primary`, `text-muted-foreground`) or, where a class can't be used (React Native props like `placeholderTextColor`, navigation theme, `StatusBar`), import the JS object from `@shopverse/design-tokens`.
  - The package build generates `dist/theme.css` (CSS variables for `:root` and `.dark`) and `dist/tailwind.css` (imports `theme.css` + the Tailwind `@theme inline` mapping `--color-x: var(--x)` and the radius scale); web `index.css` imports `@shopverse/design-tokens/tailwind.css`, mobile `global.css` imports `tailwind.native.css` (decided in M3c). Same mapping, different dark block: web `theme.css` has `.dark { }` (class toggle, shadcn's `dark:` variant is `.dark *`); native `theme.native.css` has `@media (prefers-color-scheme: dark) { :root { } }`, because react-native-css treats `.dark {}` as a plain class (no `<html>` on native) and only switches `:root` variables via that media query, which follows `Appearance`. Manual override on native = `Appearance.setColorScheme()`. Values are written in a format React Native can parse (hex/rgb, **not** `oklch`), so the same values work on both platforms. Changing or adding a token = edit `tokens.ts` → `pnpm build:shared` → both apps change. Mobile: restart Metro with `--clear` after a token change (Metro doesn't watch CSS `@import`s; JS imports of `colors` update, classes don't).
  - Alternatives: Style Dictionary (Amazon's token build tool, worth it when tokens also go to Figma / native iOS / Android XML), Tamagui (shared component library for web + native). Our simple TS file + small build script is enough for two consumers.
- Mobile app basics (decided in Phase 0.5, M2):
  - **Expo SDK pins the versions**: add mobile packages with `pnpm expo install <pkg>` (run inside `apps/mobile`), never `pnpm add`; it picks the version compatible with the SDK. Health check: `pnpm dlx expo-doctor@latest` (must be all green).
  - Mobile uses **TypeScript 6** (`~6.0.3`, what the Expo SDK expects) and extends `expo/tsconfig.base`, not the repo's `tsconfig.base.json` (that one is NodeNext for Node). Reason: Expo's tooling uses the classic TS JS API, which TS 7 (Go) no longer ships (same reason as `packages/eslint-config`). React stays at the SDK's exact version in mobile; web may be on a different patch (separate apps, separate bundles; the rule is one React copy per app).
  - `android/` and `ios/` are **generated** (Continuous Native Generation, gitignored in `apps/mobile/.gitignore`): never create or edit them; native config goes in `app.json` / `app.config.ts`.
  - `pnpm dev:mobile` = turbo builds mobile's dependencies (`--filter=@shopverse/mobile^...`), then runs `expo start --android --localhost` directly (not through turbo, so Expo's interactive keys `r`/`j` work). `--localhost`: Metro (`:8081`) listens on `127.0.0.1` only; Expo CLI sets `adb reverse tcp:8081` and opens Expo Go on the USB phone. Manual fallback: `adb reverse tcp:8081 tcp:8081` + Expo Go URL `exp://127.0.0.1:8081`.
  - `pnpm typecheck:mobile` = `tsc --noEmit`. If VS Code and the CLI disagree, restart the TS Server.
  - **Layout gotcha (found in M5):** React Native `flex-1` = `flexGrow 1, flexShrink 1, flexBasis 0` and Yoga has no `min-height: auto` (web has), so `flex-1` inside a parent whose height comes from its content collapses to 0 (the product card was 44px = only its padding → FlatList measured wrong heights → list went blank after scrolling, `onEndReached` stopped). Use `flex-1` only when the parent's height is fixed (screen root, `flex-1` chain); to stretch a content-sized child (equal-height cards in a row) use `grow`. Debug native layout with `adb shell dumpsys activity top` (real native boxes), record with `adb shell screenrecord` + `ffmpeg` frames (Git Bash: `MSYS_NO_PATHCONV=1` for `/sdcard/...`). `removeClippedSubviews` was suspected first and was innocent (change one variable at a time).
- Mobile session (decided in M8a): `lib/secure-storage.ts` is the only code that touches SecureStore; both tokens are stored as JSON under one key, with an in-memory copy. `login`/`register` save the tokens and return only the user (tokens never enter the TanStack Query cache). `getMe` returns `null` without a request when there are no tokens; a 401 keeps the tokens (M9 refreshes with them). Logout always clears the phone, even when the server can't be reached.
- Mobile forms (decided in M8b): `FormField` (label + input + error, `useController`, since native has no DOM `register()`), `FormError` and `PasswordInput` live in `features/auth/components` because only auth uses them; move `FormField`/`FormError` to `src/components/` when a second feature needs a form (checkout address). Generic pieces are already shared: `components/ui/input.tsx`, `components/form-screen.tsx` (keyboard avoiding + scroll; used by routes, which can't import feature internals). `react-hook-form` and `@hookform/resolvers` are in the pnpm catalog.
- Mobile product filters (decided in 2.4d): the filters live in a Zustand store in the products feature (`store/product-filters-store.ts`, in paise, not saved on the phone), because Home and the `/filters` screen both need them and a phone has no address bar (web: the URL). The filter form keeps its own draft and writes to the store only on "Apply". Layout (the user's design, 2026-12-30): category select box on top (`category-select.tsx`; the list opens below it inside the sheet, no modal and no extra package), then min/max price, Clear + Apply fixed at the bottom. The route wraps everything in `components/sheet-content.tsx` (bottom padding = navigation bar + what the keyboard still covers): Android moves the sheet up only into the free space above it (a 90% sheet: 10%), so without the padding a high sheet's buttons are covered, and `KeyboardAvoidingView` doesn't know about that move. Use it for every bottom sheet with an input; the height is shared with `_layout.tsx` through `config/layout.ts`. `/filters` opens as a bottom sheet (the user's choice): Expo Router `presentation: "formSheet"` with `sheetAllowedDetents: [FILTERS_SHEET_HEIGHT]` (0.6 since 2026-12-30, 0.9 before: too much empty space), the phone's own sheet, no extra package. On Android a header doesn't render inside it (the route draws the title) and lists in it get `nestedScrollEnabled`. The filters are part of the infinite query's key, so new filters start at page 1. `FormField` and `PasswordInput` moved to `src/components/` (second feature with a form); `FormError` stays in auth until another feature needs it.
- Mobile auth navigation (decided in M8c): `login`/`register` sit in `<Stack.Protected guard={!me.data}>` in the root `_layout.tsx` (`RootNavigator`); this is the only place that navigates after login. When the guard turns false the screen is removed from the stack and the screen below shows, so no `?redirect=` is needed. Loading counts as guest. Protected pages later (cart, orders) use the opposite guard. `AccountSection` (auth feature) handles loading / server unreachable / guest / logged in; `ErrorState` moved to `src/components/` when auth became its second user.
- Mobile dev network: the phone reaches the gateway through `adb reverse tcp:8080 tcp:8080` (USB), so `EXPO_PUBLIC_API_URL=http://localhost:8080/api` works on the phone and the gateway keeps its `127.0.0.1` binding. Run `adb reverse` again after reconnecting the phone. Cleartext HTTP is allowed only in dev builds; release builds use HTTPS.
- Docker env: services get config from compose `environment` (never a `.env` baked into the image). Shared values like `JWT_ACCESS_SECRET` are defined once in the root `.env` and referenced as `${VAR:?msg}`. Inside compose, hosts are service names (`mongo:27017`), not `localhost`.
- Shared dependency versions (mongoose, zod, tsx, ...) live in the **pnpm catalog** in `pnpm-workspace.yaml`; packages use `"catalog:"`. A library used by more than one package goes into the catalog.
- Seed scripts write directly to Mongo and reuse the owning service's Mongoose models (relative import). They must enforce business rules the model doesn't (e.g. `price <= mrp`).
- Product data (decided 2026-12-28, 2.1a): real titles, brands, prices, ratings and photo links from the "Amazon Reviews 2023" dataset (no scraping). The first seed run streams only the needed part and keeps it in `scripts/seed/data/` (gitignored). No clear license found → local learning only: never commit the data or publish the app with it. Stock, MRP and status are made up; USD × 85 → INR. Photos load from Amazon's servers (needs internet).
- Structured JSON logs via `@shopverse/logger`, include `service` name and request id.
- Metrics (decided in 1.2): every service has `infra/metrics.ts` (`createMetrics()` from `@shopverse/metrics`), `GET /metrics` before pino-http (no log line per scrape, never routed by the gateway) and `app.use(BASE_PATH, measureHttp)` before `express.json()`. Same metric names in every service (`http_request_duration_seconds`). Label values must be few and fixed: the route pattern `/:id`, never a real id, user id or URL.
- Lint & format (decided in Phase 0, Step 10a/10b):
  - `pnpm format` / `pnpm format:check` (Prettier, root). `pnpm lint` / `pnpm lint:fix` (ESLint, root, `--cache`): **one** root `eslint.config.mjs` lints the whole monorepo; the rules live in `packages/eslint-config/index.js` (`createConfig({ rootDir })`). Not a turbo task.
  - Why a separate package: pnpm resolves a peer dependency from the package that installs it. typescript-eslint's `typescript` peer must be TS 6 while the root keeps TS 7, so typescript-eslint is installed in `packages/eslint-config` next to `"typescript": "npm:@typescript/typescript6@…"`. `packageExtensions` and `overrides` in `pnpm-workspace.yaml` did **not** work (peers still resolved to the root TS 7). Remove the workaround once typescript-eslint supports TS 7.
  - Type-aware rules (`recommendedTypeChecked`, e.g. `no-floating-promises`, `no-misused-promises` with `checksVoidReturn.attributes: false` for JSX handlers); JS config files get `disableTypeChecked`.
  - `import-x/order`: groups `[builtin + external]` → `internal` (`@/**`) → `[parent, sibling, index]`, `@shopverse/**` counts as external, blank line between groups, alphabetical inside (autofix).
  - Web boundaries via `no-restricted-imports`: shared layers can't import `@/features|pages|app`, features can't import pages/app, nobody imports `@/features/<x>/<internal>`.
  - First full lint ~80 s (type info for every project), cached runs a few seconds. The cache only looks at the file itself: when an import was missing and is fixed later, the importing file keeps its old `no-unsafe-*` error (seen 2026-12-30). Then delete `node_modules/.cache/eslint` and lint again.
  - After `pnpm build:shared` (new exports in a shared package), run "ESLint: Restart ESLint Server" (+ "TypeScript: Restart TS Server") in VS Code: the editor's ESLint keeps the old `dist` types and shows false `no-unsafe-*` / "type could not be resolved" errors on the new imports (seen in M7b). `pnpm lint` is the source of truth.
- Service tests (decided in Phase 0, Step 10c):
  - **Integration tests through HTTP**: Supertest calls `createApp()` (no `listen`, no port) → routes → controller → service → repository → a **real** MongoDB. Our own layers are not mocked.
  - DB = **mongodb-memory-server** (real `mongod` binary pinned to the compose major `8.0.x`, cached in `~/.cache/mongodb-binaries`). `tests/global-setup.ts` starts it once and shares the URI via `provide`/`inject`. `tests/setup-env.ts` sets `process.env` before `config/env.ts` is imported, with **one database per worker** (`VITEST_POOL_ID`) so parallel test files don't wipe each other. `tests/setup-db.ts` connects, runs `Model.init()` (unique indexes, so 409 is testable) and empties collections `beforeEach`.
  - Arrange data by writing to the model directly (`insertProduct` helper); act and assert through HTTP. Auth: sign a JWT with the test secret (`authCookie(role)`); no user-service needed.
  - Files: `services/<svc>/tests/**/*.test.ts`, helpers in `tests/helpers/`. The service `tsconfig.json` includes `tests` + `vitest.config.ts` (no `rootDir`: esbuild builds, tsc only typechecks). `vitest.config.ts` repeats the `@/` alias.
  - ESLint turns off the `no-unsafe-*` rules for test files (`res.body` is `any`; asserting on it is the test).
  - Run with `pnpm test:<svc>` (turbo builds the shared packages first via `^build`).
  - mongod in tests (decided in M7a): `global-setup.ts` starts it with `instance: { launchTimeout: 30_000, args: ["--wiredTigerCacheSizeGB", "0.25"] }` and `vitest.config.ts` sets `testTimeout: 15_000`, `hookTimeout: 30_000`, in every service. Measured with `MONGOMS_DEBUG=1`: mongod's default WiredTiger cache was 7,496 MB and "WiredTiger opened" took 9–18 s on an empty test DB, because the laptop's disk was saturated (queue length 33, 37–298 ms per write, C: ~94% full with 28 GB free, ~2 GB free RAM + paging). The cap is a real fix (a test DB needs no 7.5 GB cache), the timeouts are a safety net; on a quiet machine the user suite runs in ~4 s. Raising timeouts alone did NOT fix it (still failed at 30 s): measure first. User-service tests set `BCRYPT_COST=4`.
- Web tests (decided in Phase 0, Step 10d):
  - Vitest + **MSW** (`msw/node` `setupServer`): the real api-client/axios code runs, only the network is faked by request handlers (`http.get("*/api/...")`, `HttpResponse.json`). `server.listen({ onUnhandledFrame: "error" })` (MSW 3 renamed `onUnhandledRequest`), `resetHandlers()` after each test. Not `vi.mock("axios")` or axios-mock-adapter: those couple tests to the HTTP library.
  - `environment: "jsdom"` (gives `location` for the relative `baseURL: "/api"` + `XMLHttpRequest`, which axios uses in a browser).
  - `apps/web/vitest.config.ts` = `mergeConfig(viteConfig, …)` (same plugins + `@/` alias as the app); `tsconfig.node.json` includes it. Tests are colocated: `src/**/*.test.{ts,tsx}`.
  - Component tests (since 2026-12-26): React Testing Library + `user-event` + jest-dom matchers. Shared helpers in `src/testing/`: `setup.ts` (starts/resets MSW, unmounts after each test), `server.ts` (`server`, `errorResponse`, `guestBackend`), `render.tsx` (`renderWithProviders`: new QueryClient + `MemoryRouter`). Find elements like a user does (role, label, text); check field errors with `toHaveAccessibleDescription`.
  - What gets a component test: logic (forms, error mapping, redirects, loading/error/empty states). Not every component.
  - Vitest 5 caches transformed code in `node_modules/.vitest-cache`: a run that changes code through a plugin needs `fsModuleCache: false`.
  - Run with `pnpm test:web`.
- E2E tests (decided 2026-12-26): **Playwright** for 3–5 critical web flows only, from **Phase 3** (login → product → cart, the first flow across several services), checkout added in Phase 6, all in CI in Phase 12. Mobile E2E = Maestro (Playwright can't drive native apps), Phase 12.
- Mobile tests (decided in M11b): Jest + `jest-expo` + React Native Testing Library + MSW, colocated `src/**/*.test.{ts,tsx}`, run with `pnpm test:mobile` (also part of `pnpm check`). `testTimeout: 15_000` in `jest.config.cjs` (since 2.4d): the first test of a file also loads React Native, which went over Jest's 5 s default on a busy laptop or with an empty cache. Only the edges are fake: the network (MSW) and native modules (`apps/mobile/__mocks__/<package>.ts`). In tests axios uses Node's `fetch`, on the phone XHR: the refresh logic is tested, not the phone's network layer. If a new ESM-only package fails with "Must use import to load ES Module", add it to `COMPILE_TOO` in `jest.config.cjs`; if it has a CommonJS build, map it to that in `moduleNameMapper` instead (compiling all of `lucide-react-native`'s icons made a run take 123 s, mapped 32 s). Shared helpers in `src/testing/` as on web: `setup.ts`, `server.ts`, `render.tsx` (`renderWithProviders`, async). A new test should fail when the code it covers is broken on purpose (this caught a too-weak guest test).
- After `pnpm add …@catalog:`, pnpm rewrites `pnpm-workspace.yaml` (sorted, single quotes) → run `pnpm format`.
- Visual stories (decided 2026-12-28): `docs/visual/index.html` = start page (cards), opened by double-click, no build or server. Architecture: `system.html`, `code-structure.html` (folder tree first, drawn by `tree.js`; then who uses whom, inside a service, inside web), `database.html` (ER diagram), the diagrams drawn by `diagram.js` from plain data (`nodes` + `edges`); flows: one page per story (`product-list.html`, `gateway.html`, `shared-code.html`): the page has the drawing, `STEPS` and `enter()`, and `story.js` + `story.css` add the caption, buttons, code panel, parcel and road; the other stories (`login`, `web-vs-mobile`, `docker-start`, `metrics`, `copies`, `error`, `indexing`) are only data for `board.js` + `board.css` (boxes, wires, labels that travel; format at the top of `board.js`): use this for new stories; shared `style.css`. A new page also needs a card on the start page. Diagrams need an obvious reading order (numbered columns, shelves or steps), few crossing lines (`hidden` edges light boxes up without a line), example values instead of types in the ER diagram. Update the diagrams when a service, package, dependency or Mongoose model changes. All **written by the agent** (not app code), text in Hinglish. Style (the user found the first text-heavy version hard to follow): the whole system in ONE fixed frame (no zoom: too big for the user), a parcel moves through it and the active place lights up, ONE short line per step, the real technical names ("access token", never an invented one like "chhota pass"), explanation and code only behind "Code dekho". Done (2026-12-28): all Phase 0–1 stories; from now on one new story at the end of each phase (Phase 2: `indexing.html`, done; next Phase 3: cache). Code shown in a story must be real lines from the repo: re-check them when that code changes.
- Commit after each completed step with a clear message.

---

## 10. Progress tracker (the agent keeps this updated)

- Public deployment (decided 2026-12-30): not planned now, the user decides once the project is done; don't bring it up before that. Phases 9 and 12 stay as they are (local kind, CI/CD). Before anything goes public: replace the Amazon product data and photos (no clear license), HTTPS + domain.
- Naming (decided 2026-12-29): in chat, call Phase 0 + 0.5 together just **"Phase 0" (web + mobile)**. The tag `phase-0.5`, `docs/learnings/phase-0.5.md` and the old notes keep their name.
- Current phase: **2 (Indexing) ✔️ done 2026-12-30 (`cbdf7ff`, tagged `phase-2`, pushed); next = Phase 3 (Caching), plan its steps first.** **2.1b ✔️ (`b8aa1a0`); 2.2 `explain()` ✔️ 2026-12-29.** The user's numbers (1M, page 1 `find`): COLLSCAN → SORT, 1,000,000 docs read for 24 returned, 7,318 ms on the first run after Mongo started, 2,555 ms on the second; by `_id`: 1 doc read. `docs/learnings/phase-2.md` handed over in chat. **2.3 first index ✔️ 2026-12-29** (user's numbers: `find` 1,000,000 → 27 docs read, 2,555 → 5 ms, index 9.1 MB; whole list request still 12.8 s first, then 1.2 s / 0.7 s because the count reads 1,000,000 docs, 0.6–1.1 s; 25 tests green). 2.3 committed (`72c6355`). **2.4 split (one idea per step): 2.4a ✔️ 2026-12-29** (user's numbers: count 1,000,000 → 0 docs read, 899,981 index keys, 378 ms; whole request 707–1,212 → 301–446 ms; index 9.5 MB; old index dropped; 25 tests green; next = 2.4b, wait for the user's go) = compound index `{ status: 1, createdAt: -1, _id: -1 }` replaces the 2.3 index (Mongoose never drops an index removed from the schema: drop it by hand after the rebuild); agent's 200k trial: count reads 0 docs (COUNT_SCAN), list 24 docs · **2.4b started 2026-12-29** = list filters in the backend, no new index yet (`ProductListQuerySchema`: `categoryId`, `minPrice`, `maxPrice` in paise); agent's 1M measurement with the 2.4a index: big category Shoes (13,542 active) 961 docs / 2 ms, small category Rings (44) 500,727 docs / 6.1 s (steps handed over 2026-12-29, verified in a scratch copy: 32 product tests green; `ProductFilter` in the repository has our own words, a private `toMongoFilter` turns it into `$gte`/`$lte`; whole request at 1M: Shoes 21 s the first time, Rings ~1 s once Mongo has the data in memory). **The user stops containers when the laptop gets slow: in Phase 2 give checks that need only `mongo` + `pnpm dev` in `services/product` (`localhost:4002`), no image builds** · 2.4c = the index for the filters (equality, sort, range) · **2.4d mobile filter UI ✔️ 2026-12-29** (bottom sheet; the user checked it on the phone); **2.5 cursor pagination: 2.5a backend ✔️ 2026-12-30** (user's numbers, 1M: page 37,001 1.38 s, the same products by cursor 0.014 s; 40 product tests green; `53175c3`); **2.5b web applied and checked 2026-12-30** (gateway logs on 1M: first request 0.38-0.83 s because of the count, cursor requests 0.009-0.046 s; 47 web tests, typecheck, lint, format green; sticky filter bar from `md` up added at the user's request, `40efa7e`); **2.5c mobile ✔️ applied and checked on the phone 2026-12-30** (same as web: `pageParam` = cursor, total from the first response, list `staleTime` 5 min; gateway logs: first request 0.36-0.60 s, cursor requests 0.007-0.012 s, pull-to-refresh = one request); **new filter drawer layout ✔️** (`9df5d6b`, the user's design, see section 9); **keyboard fix + 60% sheet ✔️** (`16e4b52`, `SheetContent`); **2.6 wrap-up ✔️ 2026-12-30**: story `docs/visual/indexing.html` written, `product-list.html` / `copies.html` updated to today's code, full checks green (141 tests: product 40, user 22, web 47, mobile 32); final `pnpm load:products` at 1M, 10 VUs: avg 9.58 s → 550 ms, p95 677 ms (threshold 500 ms still fails), 0.95 → 18.1 req/s, 0 errors (= the "before" numbers for Phase 3). The Postman collection has no cursor requests yet. Then Phase 3 (Caching): plan its steps first; the count on every first request is the problem left over from Phase 2. 2.5b design (the user chose automatic loading at the end of the list, no "Load more" button and no page numbers): `useInfiniteProducts` + feature component `load-more-trigger.tsx` (the browser's `IntersectionObserver`, 600px early; no library, `react-intersection-observer` is the alternative), rendered only when nothing is loading and the last load didn't fail, so it remounts after every load and also fills a tall screen; `?page=` is gone from the web URL, `product-pagination.tsx` deleted, list `staleTime` 5 min (a refetch requests every loaded part). Checked by the agent in headless Edge on 1M: 7 parts = 168 unique products, Back restores the scroll without a request; 47 web tests. Don't run typecheck, lint and tests at the same time on this laptop (typecheck ran out of memory; `pnpm typecheck --concurrency=2` was fine). 2.5a design: `GET /products?page=N` still works (web, installed mobile apps) and its `meta` now also has `nextCursor`; `?cursor=` returns `meta: { limit, nextCursor }` without page/total (no skip, no count; page is ignored); cursor = base64url JSON of the last product's `createdAt` + `id` (`services/product/src/product.cursor.ts`, encoded/decoded in the service layer), limit + 1 rows tell whether there is more; no new index. The user's numbers in the browser (1M): page 1 615 ms, page 1000 453 ms, page 3700 884 ms (3700, not 37000: gateway logs). Agent's scratch run, 1M: page 37,000 1.9-3.3 s, 888,000 index keys; next page by cursor 10-16 ms anywhere, 25-49 keys. The old 42 s for page 37,000 was before the indexes · **filter UI moved before 2.4c at the user's request (2026-12-29: wants to see the slowness on screen)**; 2.4b is now: part 1 filter backend, part 2 `GET /api/categories` (flat `{ data: Category[] }`, no `meta`: small fixed list; `category.{repository,service,controller,routes}.ts`), part 3 web filter bar (filters live in the URL in paise, inputs in rupees; `product-filters.ts` parses/builds the URL; pagination links must keep the filters). All parts applied by the user and working in the browser (2026-12-29; their numbers: filtered list 1.0-1.2 s, `maxPrice=50000` alone ~10 s = web timeout, gateway 499). Page 3 of Women > Shoes 1000-3000: `find` reads 7,504 docs, the count 899,981. **2.4b ✔️ (`2e80b43`).** **2.4c ✔️ 2026-12-29** (user's numbers: Shoes + price 6.30 s → 335 ms in the browser, max price only 2.30 s; live DB: 24 docs for the list, 0 for the count, index 24.8 MB; ~32 ms when repeated; 33 tests green; commit + learnings handed over; next = 2.4d mobile filter UI, wait for the user's go, then 2.5): new index `{ status: 1, categoryId: 1, createdAt: -1, _id: -1, price: 1 }` (equality, sort, range), the 2.4a index stays for the list without a category. Agent's 1M trial in a scratch DB (dropped): Shoes find 961 → 24 docs, Rings 500,727 → 24, Shoes + price find 2,606 → 24 docs and count 899,981 → 0 docs (13,543 index keys), ~25 MB; price before the date keeps the old plan for the Shoes list. Still slow by design: price without a category (count reads ~900k index keys, ~1.6 s). Run the product and web test suites one after the other, not together (web workers time out); verified in a scratch copy: product 33 tests, web 49, lint green, screenshot with the 1M data OK. Products sit only in 2nd/3rd level categories and the filter is an exact match (a parent like "Women" shows 0 products). Then 2.4c index, then the mobile filter UI. Docker for this: `docker compose build product-service gateway`, `docker compose up -d gateway` (no Prometheus/Grafana), UI via `pnpm dev:web`. Details of 2.3: `{ createdAt: -1, _id: -1 }` (the list's sort); agent's 20k trial: IXSCAN → FETCH → LIMIT, 26 docs read instead of 20,000. `countDocuments` still reads everything (to fix in 2.4 with `status` in the index). Step **2.1a ✔️** (2026-12-28, checked on the live stack: 18,002 active of 20,000, `pnpm check` green; real products instead of Faker ones: new `scripts/seed/dataset.ts`, rewritten `seed-products.ts`; verified in a scratch copy: 20,000 products, 502 categories, download + insert 37 s). Then **2.1b**: grow to 1M with copies of the real ones (the originals inserted last, so they are on the first pages) and measure; the documents are bigger than the Faker ones (avg 1.6 KB), so take new "before" numbers. **2.1b applied and measured 2026-12-28.** The user's numbers, 20k → 1M: 1 VU avg 54 ms → 2.28 s; 10 VUs at 1M avg 9.58 s, 0.95 req/s, 0 errors; page 37,000 through the gateway → 503 after 42 s. The laptop became very slow with 1M products + Docker + lint/format/typecheck at once (the user stopped Docker): run heavy checks one at a time, with Docker stopped when it isn't needed. Agent's trial in a scratch DB (dropped): 1M in 191 s, 913 MB on disk; list 20k → 1M: 1 VU avg 55 ms → 2.2 s, 10 VUs 313 ms → 9.4 s (~1 req/s, mongo ~850 % CPU; the web app gives up after 10 s); in Mongo page 1 `find` ~1.7 s + count ~0.6 s, page 37,000 `find` 19 s (= the 2.5 cursor pagination problem). Don't reveal the cause before 2.2. Then 2.2 `explain()` · 2.3 first index · 2.4 filters + compound indexes · 2.5 cursor pagination (backend, web, mobile) · 2.6 wrap-up + visual story. Phase 1 (Observability) ✔️ 2026-12-28 (tagged `phase-1`). Phase 0.5 ✔️ (tagged `phase-0.5`), Phase 0 ✔️ (tagged `phase-0`).
- **Phase 3 (Caching) plan (proposed 2026-12-30, waiting for the user's go on 3.1):** 3.1 Redis in Docker + `redis-cli` (no app code) · 3.2 cache the list total (cache-aside + TTL), measure against 0.55 s avg / 18.1 req/s · 3.3 cache the product detail, see stale data after an admin update, fix with invalidation · 3.4 stampede (many users at the moment the key expires) · 3.5 Redis down: the shop must keep working · 3.6 rate limiting on login (needs `trust proxy`) · 3.7 cart: 3.7a shared package for `validate.ts` / `error-handler.ts` (rule of three), 3.7b cart-service, 3.7c web, 3.7d mobile (ask first whether to extract a shared API package) · 3.8 first Playwright test (login → product → cart) · 3.9 wrap-up + visual story (cache), tag `phase-3`. One new idea per step.
- Current step: **1.1 k6 baseline ✔️ done (`1288510`); 1.2 `/metrics` ✔️ (2026-12-28, checked on the live stack); 1.3 Prometheus ✔️ (`b4ef154`; `deploy/monitoring/prometheus/prometheus.yml`, scrape every 5 s, UI on `127.0.0.1:9090`, static targets until replicas need discovery in 1.6); 1.4 Grafana ✔️ (2026-12-28; `grafana/grafana:13.4.1` on `127.0.0.1:3000`, datasource + dashboard provisioned from `deploy/monitoring/grafana/`, needs `GRAFANA_ADMIN_PASSWORD` in the root `.env`; a changed dashboard JSON needs `docker compose restart grafana`); 1.5 load test + dashboard ✔️ (`506b761`; `db_command_duration_seconds` from the Mongo driver events, `pnpm load:ramp`, `pnpm load:product-detail`; the list is a COLLSCAN: 10,000 docs read for 24); 1.6 replicas ✔️ (2026-12-28; `docker compose scale product-service=3`, Prometheus `dns_sd_configs`, Grafana legends per `instance`, gateway `least_conn` for product_service; 50 VUs, 1 → 3 copies: list 64 → 56 req/s = no gain, by id 275 → ~510; `least_conn` vs round robin: same req/s, p95 203 → 124–142 ms; the default stays 1 copy); 1.7 wrap-up ✔️ (2026-12-28; tools table in `docs/learnings/phase-1.md`, tagged `phase-1`); next = Phase 2 (Indexing), plan its steps first.** **The user found Phase 1 very difficult: in Phase 2 use one new idea per step, everyday examples first, and at most one small table of numbers per message.** Load test script: `pnpm load:products [--vus N] [--duration Ns]`, defaults 10 VUs / 20 s. The user's numbers are in `docs/learnings/phase-1.md` (limit ~65 req/s; mongo ~880 % CPU at 100 VUs). The user finds load-test output hard to read: explain numbers with small examples, one run at a time, and take CPU readings for them. Step 1.1: `load-tests/products-list.js`, compose service `k6` (`grafana/k6:2.4.0`, profile `load-test`, calls `http://gateway`), ESLint global `__ENV`, `docs/learnings/phase-1.md`. Agent's trial run (dev stack, 12 s each; p95 / req/s): 1 VU 54 ms / 30 · 10 VUs 209 ms / 65 · 50 VUs 1.23 s / 64 · 100 VUs 2.33 s / 62 · 200 VUs 4.45 s / 56, 0 errors; CPU: mongo 680–970 %, product-service ~80–110 %, gateway 10–20 %. Don't reveal the cause early: the user finds it with metrics in 1.5 (and that replicas alone may not help in 1.6). Mobile tests ✔️ (`d6495ea`, 2026-12-26): 14 new mobile tests (login/register forms, `logout`); 15 deliberate code breaks are all caught. Before that: web tests ✔️ (`8a1d3c4`): 37 new web tests (login/register forms, `GuestRoute`, `getSafeRedirect`, `ProductList`); 17 deliberate code breaks are all caught. They found a bug, fixed: `getSafeRedirect("/.//evil.com")` returned `//evil.com` → React Router refused it and the app showed its crash page after login. Next: Phase 1, Step 1.1 (k6 baseline). API paths in one file ✔️ (`c2603de`, `packages/shared-types/src/endpoints.ts`, 2026-12-26). A shared `@shopverse/api` package (product fetchers, `ApiError`, `authKeys`, `formatPrice`, retry rule) was built and **reverted before commit** the same day: the user found the `createProductsApi(client)` indirection confusing, and with 2 features the gain is small. Fetchers stay duplicated in web and mobile; ask the user again when cart (Phase 3) has to be written twice, don't extract it unasked. Then Phase 1; proposed plan: 1.1 k6 baseline · 1.2 `/metrics` with `prom-client` · 1.3 Prometheus · 1.4 Grafana · 1.5 load test + dashboard · 1.6 product-service replicas · 1.7 wrap-up. Docker build fix ✔️ done (`548e7aa`, 2026-12-26; full stack healthy, both `dev` images 746 MB, hot reload via Compose Watch works, products load through the gateway). Two root causes of the 3.72 GB dev images: (1) the whole workspace was installed (React Native; lockfile 16,190 → 5,013 lines after `turbo prune`), (2) `COPY . .` took `apps/mobile/android` (1.4 GB Gradle output: gitignored, but not in `.dockerignore`). Measured by the agent with scratch Dockerfiles: product/user `dev` image 3.72 GB → 746 MB, cold build of one service 391 s, rebuild after a mobile-only dependency change 15 s (install cached), after a `src/` change 19 s; all 5 images start and answer `/health`. A change to the root `package.json` or the pnpm catalog still reruns the install. M11c ✔️ (`c27f72d`, 2026-12-26): learnings written, whole repo green (55 tests), final phone check seen in the gateway logs (expired token `me 401 → refresh 200 → me 304`, register 201, logout 204, login 200, reopen → `me 200`). M11b ✔️ mobile tests (`5dcb701`, 2026-12-26; `format:check`, `lint`, `typecheck`, `test` green for the whole repo: mobile 10, web 5, user 21, product 19 tests). Checked by the agent in a scratch copy: 10 tests green, and breaking `api-client.ts` in 8 ways makes a test fail each time. Findings: `jest.config.cjs` must compile msw's ESM dependencies (`transformIgnorePatterns` + `.mjs` transform); Expo's native `fetch` is an empty stub in Node → `EXPO_PUBLIC_USE_RN_FETCH=1`, set in `jest.config.cjs` because the preset's setup runs before `setupFiles`; run Jest through the pnpm script (its shim sets `NODE_PATH`; a direct `node …/jest.js` can't find `@babel/runtime`). M11a ✔️ ESLint for mobile (`0fc1369`, 2026-12-26; lint, typecheck:mobile, format:check green: React hooks rules + one-way import boundaries + `axios`/`expo-secure-store`/RN `SafeAreaView` import bans; only finding = 4 `react-hooks/refs` false positives in `form-field.tsx`, fixed by destructuring `field`). M11 as a whole (ESLint for mobile, Jest + jest-expo + RNTL + MSW refresh-flow tests, mobile in `pnpm check`, `docs/learnings/phase-0.5.md`, tag `phase-0.5`). **M10 ✔️ done 2026-12-22.** **M10c ✔️** (iOS simulator build on EAS) started 2026-12-22: new `eas.json` profile `preview-simulator` (`extends: "preview"` + `ios.simulator: true`, so bundle id `com.shopverse.app.preview`, JS bundle inside like the APK; no Apple account/signing needed). Agent checked in a scratch copy: `eas config --platform ios --profile preview-simulator` resolves `simulator: true` + the preview env, prettier green. First iOS build `883ef615-79f4-4cdb-9d74-4b6c08126d29` started 2026-12-22 from `apps/mobile`: no Apple-account prompt (simulator = no signing), remote `buildNumber` initialized to 1 (iOS twin of `versionCode`); EAS asked the export-compliance question (yes = standard/exempt encryption only: OS TLS + Keychain) and couldn't write it into the dynamic `app.config.ts` → add `ios.infoPlist.ITSAppUsesNonExemptEncryption: false` by hand (done after the build, checked with `eas config`). **Build finished green** 12:45 → 12:50 (~6 min incl. queue; prebuild + CocoaPods + Xcode compile + JS bundle on an EAS Mac), artifact = `.tar.gz` with the simulator `.app` (Mac Simulator only, not testable here; iOS UI stays untested on a device). **M10b** ✔️ (`eas.json` profiles + preview APK) started 2026-12-21, split into M10b-1 (Expo account, eas-cli 10.0.3 → latest, `eas init` projectId in `app.config.ts`, `eas.json` with `base` profile (node 24.11.1, pnpm 10.28.1, `EXPO_PUBLIC_API_URL` because `.env` is gitignored and not uploaded) + development/preview/production via `extends`, `eas-build-post-install` builds the shared packages (their `dist` is gitignored), cloud build = EAS-managed keystore; chose EAS cloud over local Gradle: `eas build --local` does not run on Windows, C: disk is the bottleneck, M10c needs EAS anyway) → install the APK, **observe** the expected cleartext block (`CLEARTEXT communication to localhost not permitted`) · M10b-2 config plugin allowing cleartext only to localhost in the preview variant. Progress M10b-1: `eas init` was first run in the repo root by mistake → stray root `app.json` (deleted; run Expo/EAS commands in `apps/mobile`); project `@rohandaddekar/shopverse` id `2f3da68d-6980-4903-8c7e-83a5406e88bf`; first preview build `f687de3e-30aa-449d-9772-1355336ec285` started 2026-12-21 16:48, **finished** 20:10 (3 h 22 min wall time, mostly the free-tier queue; APK artifact on expo.dev, commit `c38d48e`); APK (102.9 MB universal, all ABIs) downloaded with `curl.exe -L --ssl-no-revoke` (fresh boot: schannel `CRYPT_E_REVOCATION_OFFLINE`) and installed next to the dev build; **observed 2026-12-22:** ShopVerse (Preview) opens without Metro (bundle inside the APK) and shows "Could not reach the server" while phone Chrome loads the products through the same `adb reverse` + gateway (= network path fine, only the release app is blocked: Android 9+ default cleartext policy; debug builds get `usesCleartextTraffic` from the debug manifest); M10b-1 ✔️. **M10b-2 started 2026-12-22**: local config plugin `apps/mobile/plugins/with-cleartext-domains.cjs` (manifest `android:networkSecurityConfig` + dangerous mod writing `res/xml/network_security_config.xml` with `cleartextTrafficPermitted` for `localhost` only), added in `app.config.ts` only for `variant === "preview"` (`variantPlugins`). Verified by the agent in a scratch copy: `expo config --type introspect` shows the attribute for preview only (not development/production), the mods compile and write the XML, tsc/eslint/prettier green. Findings: a local plugin must be referenced by path (an `import` in `app.config.ts` → `Cannot find module`); a `.ts` plugin loads but can't typecheck (`node:fs`: mobile TS 6 has no Node types, on purpose) → `.cjs` like `metro.config.js`; a full `expo prebuild` in the scratchpad hung in Expo's `withPackageRefactor` (tinyglobby pattern built from a backslash Windows path; the scratch path's `\s`, `\4…` act as escapes → crawls the disk), not related to the plugin. Files applied + committed (`1274b6a`). **Second wrong-folder run (2026-12-22):** `eas build` started in the repo root → generated a root `eas.json` (staged) + `app.json` with `android.package` `com.rohandaddekar.shopverse`, a new EAS keystore for that id, "SDK < 41" warning (root has no `expo` dependency); cancelled, stray files removed. Rule: every `eas`/`expo` command runs in `apps/mobile`; prompts for an app id / new keystore / "Generated eas.json" = wrong folder, Ctrl+C. The root build `48b94c9a` errored by itself (can't be cancelled). Correct preview build `008cc214-6ca2-44cc-9c8e-0c17b1c9322d` started 2026-12-22 from `apps/mobile` (same keystore "Build Credentials q1Ex6xwTDm", env `EXPO_PUBLIC_API_URL` + `APP_VARIANT` from the profile; archive 374 MB = whole monorepo, `.easignore` candidate). Build finished in 15 min (12:11 → 12:27; yesterday's 3 h was the queue), fingerprint `3f05a830…` → `e80f05fb…` (native config changed), versionCode still 1 (no `autoIncrement` for preview; `adb install -r` allows same code, only blocks downgrades). Installed with `adb install -r` over the old preview (same app id + same EAS keystore = in-place update, dev build untouched). **M10b-2 ✔️ / M10b ✔️ done (2026-12-22):** preview APK loads the products through `adb reverse` + gateway. Next: M10c (iOS simulator build on EAS), install with `adb install -r`, products load through the gateway. M10a ✔️ done (`c38d48e`, 2026-12-21, `pnpm check` green; checked on the phone: ShopVerse (Dev) installed next to Expo Go, products + detail, login survives kill + reopen, theme toggle, Fast Refresh, expo-dev-client dev menu). After the PC restart Metro logged "Error while reading cache, falling back to a full crawl" (corrupt file-map cache, harmless, rebuilt itself; `--clear` if it repeats). Disk before M10: C: 41 GB free (npm cache 19 GB, Docker build cache 12.6 GB reclaimable, Gradle cache 9.5 GB, Android SDK 17.7 GB incl. NDK 23 + 25 = 3.7 GB, AVD 11.4 GB); user chose to continue without cleanup. `LongPathsEnabled` = 1. First `expo run:android` (2026-12-21): NDK 27.1 + Build-Tools 37 + Platform 37 auto-installed (NDK unzip ~20 min: disk 0% idle, queue 11–14, ~1.7 GB free RAM); attempt 1 failed after 44m57s on a transient Maven Central TLS handshake (URL fine on retry); attempt 2 (5m40s, 331 tasks up-to-date) failed with `ninja: manifest 'build.ninja' still dirty after 100 tries` in react-native-worklets + react-native-screens. **Root cause measured:** CMake 3.22.1's bundled ninja **1.10.2** is not long-path aware; prefab inputs of build.ninja under pnpm's `node_modules/.pnpm/<pkg>@<ver>_<hash>/…/.cxx/…` are 257–273 chars (> 260), ninja can't stat them → treats them as missing → regenerates forever. `LongPathsEnabled` only helps programs whose manifest opts in (ninja ≥ 1.12). Fix handed over: replace `Sdk\cmake\3.22.1\bin\ninja.exe` with official ninja 1.12.1 (backup kept), machine-level, nothing in the repo or generated `android/`. Dev build then succeeded after a PC restart; `com.shopverse.app.dev` installed on the phone. **Docker pain measured (2026-12-21, the M2 problem got worse):** `expo-dev-client` changed the lockfile → `docker compose up --build --watch` rebuilt from `pnpm fetch`: **1,894 s**, services' `dev` images **1.57 GB → 3.72 GB** each, "unpacking to image" alone ~970 s per service (disk-bound), then BuildKit died with `Unavailable: error reading from server: EOF` at "resolving provenance" (images were already tagged and usable). C: 25 GB free, Docker build cache 19.8 GB (15.9 GB reclaimable). Workaround: `docker compose up --watch` without `--build` when only mobile deps changed. Real fix candidate: `turbo prune <svc> --docker` (pruned lockfile, backend installs only its own deps), proposed as a small step after M10a. M9 ✔️ done (2026-12-21, `pnpm typecheck:mobile` + `lint` + `format:check` green): mobile `lib/api-client.ts` response interceptor 401 → single-flight refresh (`POST /users/refresh` with the body token, `saveTokens`) → retry once; `_sentAccessToken` (set by the request interceptor) skips a second refresh when a late 401 was sent with an already-replaced token; guests (no token sent) never refresh; refresh 401 → `clearTokens` + `setSessionExpiredHandler` → auth feature `handleSessionExpired` (wired at module level in root `_layout.tsx`, web does it in `app/providers.tsx`); refresh network/5xx keeps the tokens; login/register/logout pass `skipAuthRefresh` (logout: a refresh would rotate the token being revoked). **Observed first** with `ACCESS_TOKEN_TTL_SECONDS=60`: app open past expiry still showed the user (`me` `staleTime: Infinity`, no request), kill + reopen → `/me` 401 → logged out although a valid refresh token was stored. **Checked in the gateway logs:** kill + reopen after expiry → `me 401 → refresh 200 → me 304`; `refreshTokens` doc deleted in Compass → `me 401 → refresh 401` → guest, login works again; temporary "3 parallel /me" button → `3× me 401 → 1× refresh 200 → 3× me 304`. Readable gateway logs without new tools: `docker compose logs -f --tail 0 --no-log-prefix gateway` piped into PowerShell `ConvertFrom-Json` + `-f` format (health lines filtered); proper log UI = Loki/Grafana in Phase 12. Reminder: "Could not reach the server" while the gateway is healthy = `adb reverse tcp:8080` missing (Expo only re-creates 8081). M8 ✔️ done (2026-12-19), split into: M8a ✔️ (2026-12-19; checked on the phone via gateway logs: register 201, `/me` 200 after an app restart, logout 204, login 200) session layer, no UI (`lib/secure-storage.ts`, `X-Client` + Bearer request interceptor, `features/auth/api`; temporary `AuthCheck` on the Account tab, removed in M8c) · M8b ✔️ (2026-12-19; phone checks reported OK incl. keyboard) `Input` + login/register forms (React Hook Form `Controller`) · M8c ✔️ guest-only routes + Account tab (checked in the gateway logs: register 409 and 201, `/me` 200 after an app restart, no `/me` after logout + restart, Retry after a gateway restart). M7 ✔️ done (`pnpm check` green): M7a ✔️ (user-service integration tests for the existing web cookie flow: 12 tests in `health.test.ts` + `auth-web.test.ts`, helpers `registerInput` / `setCookieLine` / `cookiePair`, same setup as product-service + `BCRYPT_COST=4`; mongod startup fix, see section 9. Measured: with the Docker stack running the suite failed (mongod didn't start in 30 s), after `docker compose stop` green in 6 s) · M7b ✔️ (`24ee3af`; mobile token mode: `X-Client: mobile` → tokens in the JSON body, refresh/logout read the body token, shared response schema, tests) · M7c ✔️ (`5d48a13`; user collection items 13–20 mobile flow, product 06a–06c Bearer write; newman run: user 20 requests / 41 assertions / 0 failed, product 06a–c green; found stale item `16 ERR unknown route` (`/nope` → SPA 200 since Step 9i) → `/api/nope`). M6 ✔️ done (`b115e24`, `pnpm check` green, gallery swipe checked with a 3-image PATCH via PowerShell `Invoke-RestMethod -SessionVariable` (cookie login without Postman); opening a card right after the PATCH showed the OLD 1-image list data as `initialData` until the list was refreshed = stale-cache preview for Phase 3): shared `components/not-found.tsx` (`Link dismissTo` home), feature `error-state.tsx` (moved out of `product-list.tsx`), `api/get-product.ts` with `initialData` searched in the infinite cache (`InfiniteData` → `pages[].data`), `product-gallery.tsx` = horizontal paging `FlatList` + dots, `product-details.tsx` (404 checked before `isLoadingError`, header title via `<Stack.Screen options>`), route validates `id` with `ObjectIdSchema`). M5 ✔️ done (`pnpm check` green): `expo-image`, `features/products` with `productKeys.infinite(limit)` + `infiniteQueryOptions` (`select` flattens pages), `ProductCard`, `ProductList` = 2-column `FlatList` + `onEndReached` guard + footer states + `RefreshControl`; then observe "pull-to-refresh refetches every loaded page" in the gateway logs and fix with `keepOnlyFirstProductsPage`. **Measured:** after scrolling 10 pages, pull-to-refresh sent **10 requests → 1** after the fix (refetching an infinite query re-requests every loaded page; a focus refetch still does, revisit if it hurts; `maxPages` is the alternative). `expo-image` ~58.0.x (in Expo Go; not styled by NativeWind → `style` prop). `isLoadingError` (first page failed) vs `isFetchNextPageError` (keep loaded pages, Retry in the footer). Lesson: `expo install` of a library with a config plugin (`expo-image`, `expo-splash-screen`) rewrites `app.json` in Expo's JSON style → `prettier --check` fails → run `pnpm format` after such installs (same as after `shadcn add`). M4 ✔️ done (`90baff4`, `pnpm check` green): `apps/mobile/.env.example` (+ gitignored `.env`) with `EXPO_PUBLIC_API_URL=http://localhost:8080/api`; `config/env.ts` validates it with Zod (`z.url()`, `safeParse` + `z.prettifyError` → throws at startup). Metro inlines each literal `process.env.EXPO_PUBLIC_X` at bundle time (in the bundle = public, restart Metro after `.env` changes). `lib/api-client.ts` = web's minus cookies/refresh: full `baseURL` from env, `ApiError` + `toApiError` duplicated from web (shared error schema from `@shopverse/shared-types`, first runtime import of a shared package on mobile, Metro resolved it without config), interceptor only converts errors (M9 adds refresh). `lib/query-client.ts` = web settings + `focusManager.setEventListener` on `AppState` ("active" = focus; web uses window visibility). `QueryClientProvider` wraps the root `ThemeProvider`. Temporary `ApiCheck` on Home (removed in M5). `axios` + `@tanstack/react-query` moved to the pnpm catalog. Native apps have no CORS (browser-only rule). Observed in gateway logs: user agent `ExpoGo/58.0.7`, a `304` on a repeat request (Android's HTTP stack sent `If-None-Match` for Express's default ETag; JS still sees 200), first request ~4.8 s (cold). M3 ✔️ done. M3d-b ✔️ done (`pnpm check` + `expo-doctor` 20/20 green): mobile `features/theme` = `store/theme-store.ts` (Zustand `persist` + `createJSONStorage(() => AsyncStorage)`, same key/`THEMES` as web; `applyTheme` = `Appearance.setColorScheme(theme === "system" ? "auto" : theme)`, called inside `setTheme` and `onRehydrateStorage`, i.e. outside React, so the theme is set before the splash hides; RN 0.88 resets with `"auto"`, not `null`), `hooks/use-theme-hydrated.ts` (`useSyncExternalStore(persist.onFinishHydration, persist.hasHydrated)`), `components/theme-picker.tsx` (3 `Button`s as a segmented control, `role="radiogroup"` / `role="radio"` + `aria-checked`) on the Account tab. Root `_layout.tsx`: module-level `void SplashScreen.preventAutoHideAsync()`, `return null` until hydrated, then `SplashScreen.hide()` (AsyncStorage is async → first render would use the default theme = hydration flash; the mobile counterpart of web's FOUC). Installs: `@react-native-async-storage/async-storage` 2.2.0, `expo-splash-screen` ~58.0.15 (`expo install` added its config plugin to `app.json`), `zustand` moved to the pnpm catalog. Lesson: after stopping Metro for installs, Expo Go disconnects → "No apps connected" on `r`; press `a` in Metro (or open `exp://127.0.0.1:8081`) to reconnect. M3d-a ✔️ done (`b278239`): `features/theme` in web = `store/theme-store.ts` (Zustand `persist`, key `shopverse-theme`, `THEMES` const + `Theme` type, default `system`), `components/theme-sync.tsx` (renders null, mounted in `AppProviders`; toggles `<html class="dark">` + `style.colorScheme`, listens to `matchMedia` only in `system`), `components/theme-toggle.tsx` (shadcn `dropdown-menu` radio items in the header; sun/moon icon via `dark:hidden` CSS, not JS, so `system` is right; `THEMES.find` narrows Radix's string instead of a cast). `index.html` inline head script applies the class before first paint (FOUC was visible with CPU throttling); it duplicates the key + persist format (`{state:{theme},version}`), keep in sync. Phase 12 CSP will need its `sha256` hash. Lesson: shadcn-generated files break `import-x/order` → run `pnpm lint:fix; pnpm format` after every `shadcn add`. M3c ✔️ done (`pnpm check` green 2026-12-18): `components/ui/button.tsx` + `text.tsx` copied from the react-native-reusables registry (its CLI expects NativeWind v4; we own the code like shadcn), `lib/utils.ts` = `export { cn } from "cn"` (same as web), `class-variance-authority` + `cn` moved to the pnpm catalog, `@rn-primitives/slot` for `asChild`. RN text styles are not inherited from a parent View → `TextClassContext` (Button passes its text classes to the `Text` inside). Home tab `headerShown: false` + `SafeAreaView edges={["top"]}` (edge-to-edge Android drew content under the status bar once the header was gone). Dark mode: `app.json` `userInterfaceStyle: "automatic"`, design-tokens generates `theme.native.css` / `tailwind.native.css` (see section 9), `hooks/use-color-scheme.ts` (always `light`|`dark`), `lib/navigation-theme.ts` (React Navigation `Theme` from tokens: primary, background, card, text, border, notification) in a root `ThemeProvider` → header, tab bar, screen bg follow the scheme; layouts no longer hardcode `colors.light`; only `tabBarInactiveTintColor` reads `colors[scheme]`. Web CSS output byte-identical. M3b ✔️ done: NativeWind **v5 RC** (`nativewind@5.0.0-rc.2` + `react-native-css@4.0.0-rc.1`, exact pins; chosen over v4 stable because it uses Tailwind v4 like web, so both apps import the same token CSS; upgrade to stable when released). Pipeline: `metro.config.js` (`withNativewind`) + `postcss.config.mjs` (`@tailwindcss/postcss`) compile `src/global.css` at bundle time into JS style data; classes keep `var(--x)` references, so dark mode only swaps variables. `nativewind-env.d.ts` (committed) adds `className` types. `global.css` imported once, first line of root `_layout.tsx`. Mobile-only devDependency `lightningcss@1.30.1` (exact): `react-native-css` needs that exact version, Tailwind brings 1.33 → "failed to deserialize … Specifier"; declaring it in mobile scopes the fix (web keeps 1.33). `tailwindcss` moved to the pnpm catalog. design-tokens now also generates `dist/tailwind.css` (imports `theme.css` + the `@theme inline` color/radius mapping) → web `index.css` keeps only the font mapping (built web CSS byte-identical). ESLint: CommonJS block for `*.cjs` + `apps/mobile/metro.config.js`. Navigator props (tab tint, header) keep `colors.light.*` (props, not `className`). Checked: phone shows the same screens via classes; `primary` → red changed web + tab bar + link. **Lesson: Metro doesn't track CSS `@import`s** (Tailwind inlines them), so after a token change the JS-driven tab bar updated but the `text-primary` link stayed stale until `expo start --clear`. Also: a leftover Metro on 8081 + `--clear` → "Failed to start watch mode" + adb not responding → stop the old Metro, `adb kill-server; adb start-server`, `adb reverse tcp:8080 tcp:8080`. M3a ✔️ done: `main: "expo-router/entry"`, `src/app/` = routes (Expo Router auto-detects `src/app`): root `_layout.tsx` = `Stack` (`(tabs)` without header, `products/[id]` titled "Product"), `(tabs)/_layout.tsx` = JS `Tabs` (Home `index`, `account`) with `lucide-react-native` icons (same icon set as web; needs `react-native-svg`), `products/[id].tsx` placeholder with `useLocalSearchParams`. Chose JS `Tabs` over `NativeTabs` (fully styleable with our tokens, lucide icons). `app.json`: `scheme: "shopverse"` (deep links), `plugins: ["expo-router"]` (added by `expo install`), `experiments.typedRoutes` → `config/paths.ts` returns `Href`, a wrong URL is a type error ("Did you mean '/account'?"). Typed-route files `.expo/types/` + `expo-env.d.ts` are generated by `expo start`, gitignored, and excluded in `.prettierignore` + ESLint `globalIgnores`; `tsconfig.json` include lists them (else Expo rewrites it in its own format). Checked on the phone: tabs, stack push (tab bar hidden), back via header + Android back gesture, deep link `adb shell am start -a android.intent.action.VIEW -d "exp://127.0.0.1:8081/--/products/<id>"` (Expo Go URL format `exp://…/--/<route>`). Lessons: (1) **Windows `EPERM … rename` during `pnpm install` / `expo install` = a running Metro/Vite holds files in `node_modules`** → stop `dev:mobile`/`dev:web` before installing; a broken install leaves `expo` missing → `pnpm install` repairs it. (2) Peer warnings `@react-native/metro-config 0.89 vs 0.88.2` (RN CLI only, Expo uses its own Metro config) and `react-dom 19.3.1 vs react 19.3.0` (web-only renderer, unused on native) are harmless; `expo-doctor` 20/20. (3) `expo-doctor`'s config-schema check needs the network (`fetch failed`/TLS = retry later). (4) `adb devices` empty while Windows shows "Android Composite ADB Interface" = stale adb server → `adb kill-server; adb start-server`, then re-run `adb reverse tcp:8080 tcp:8080`. M2 ✔️ done: `apps/mobile` from `create-expo-app` `blank-typescript` (template's `.claude/`, `AGENTS.md`, `LICENSE`, `App.tsx` removed), Expo **SDK 58** (React 19.3.0 exact, React Native 0.88.2), TypeScript **6** in mobile, `index.ts` → `registerRootComponent(HelloScreen)` from `src/hello-screen.tsx` (temporary, `StyleSheet` + `colors.light.*` from design-tokens). No `metro.config.js` needed: Metro resolves pnpm workspace packages and the `@/` alias (from tsconfig) out of the box. Checked: `expo-doctor` 20/20, typecheck, lint, format, "Hello ShopVerse" on the phone in Expo Go, Fast Refresh on save. VS Code showed "Cannot use JSX unless the '--jsx' flag is provided" → the TS Server had read `tsconfig.json` before `pnpm install` (so `extends: "expo/tsconfig.base"` didn't resolve); fixed by "TypeScript: Restart TS Server" (CLI typecheck is the source of truth). **Measured (learning method step 2):** adding mobile made `docker compose build` after a lockfile change go from **76 s → 640 s** and the services' `dev` images **884 MB → 1.57 GB**, because the Dockerfiles `pnpm fetch`/`install` the whole workspace (incl. React Native) although the backend doesn't need it; runtime images unchanged (web 93.5 MB, same image). Not fixed yet (feel it first; candidates: per-package install in Docker, revisit in Phase 1/12). M1 ✔️ done (no code): SDK Platform 36, Build-Tools 36.0.0 (stable, not rc), Platform-Tools 37.0.3, Emulator 37.3.10, JDK 17 (OpenLogic); User PATH = `platform-tools` + `%ANDROID_HOME%\emulator` + `%ANDROID_HOME%\cmdline-tools\latest\bin` (old `Sdk\tools` and `Sdk\` removed; a PATH change needs a full VS Code restart). Phone `902b27e7` authorized (`unauthorized` fixed by accepting the RSA prompt). `adb reverse tcp:8080 tcp:8080` → phone Chrome loads the web app + API through the gateway (gateway logs: Android UA, `clientIp` = Docker bridge `172.18.0.1`). Optional backup emulator: `Pixel_7_Pro_Edited_API_34`. cmdline-tools is 11.0 (old, works; update optional). M0 ✔️ done: `@shopverse/design-tokens` (`src/tokens.ts` light/dark hex + `radius`, `satisfies Record<ColorName, string>` keeps dark in sync, `build-css.ts` writes `dist/theme.css` after `tsc`, export `./theme.css`); web `index.css` imports it, no color values left there (shadcn `add` may re-insert `:root` vars → move them to `tokens.ts`). Token edits need `pnpm build:shared` (dev only runs `tsc --watch`). Checked: build/typecheck/5 web tests/lint/format green, built web CSS has the token values. Phase 0.5 decisions: Expo + Expo Router + NativeWind + react-native-reusables; Jest + jest-expo + RNTL for mobile tests; mobile auth = body tokens + `expo-secure-store` + Bearer (backend change in M7); phone over USB with `adb reverse`; Android tested on a real phone, iOS only configured + compiled with EAS Build (no Mac/iPhone); web first, then mobile, in every later phase; UI not shared, fetchers duplicated first. Steps in section 8.
- Phase 0 last step — 10e ✔️ done: runtime images measured (product 274 MB / user 275 MB, our layer only 31 MB; src-only rebuild 31 s, root `package.json` change 76 s), Steps 9–10 + Phase 0 summary written in `docs/learnings/phase-0.md`, `pnpm check` script, final check passed (5 containers healthy; register/logout/login/me through `:8080`; direct `:4001`/`:4002` refused; 10,000 products in Mongo = 9,048 active shown publicly + 682 draft + 270 archived). Pre-commit hooks: not added (optional; revisit with CI in Phase 12). 10d ✔️ done: 5 api-client refresh-flow tests with MSW (`37f98f9`). 10c ✔️ done: 18 integration tests (`641738b`); they caught 2 real bugs, fixed in `750d4d7`: Mongoose `minimize` dropped `attributes: {}` (→ `minimize: false` + mapper fallback `?? {}`), deprecated `new: true` → `returnDocument: "after"`. Lesson: after changing `packages/eslint-config`, restart the VS Code ESLint server (it caches the imported config); `pnpm lint` is the source of truth. Step 10 parts: 10a ✔️ Prettier (explicit `.prettierrc.json`, exact version, `.editorconfig`, VS Code settings/extensions, one formatting commit) · 10b ✔️ ESLint (typescript-eslint, import groups autofix, one-way import + feature `index.ts` boundaries; autofix + 7 manual fixes in `ef2d0e1`) · 10c ✔️ product-service tests (Vitest + Supertest) · 10d ✔️ web api-client refresh-flow test (Vitest) · 10e ✔️ `docs/learnings/phase-0.md` + runtime image sizes + final Phase 0 check. Step 9 ✔️ done (9a–9i). 9g ✔️ done: 9g-1 error shape · 9g-2 auth API layer · 9g-3 login/register pages · 9g-4 redirects + guest-only routes + `config/paths.ts` refactor.
- Completed: Steps 1–8 (product-service CRUD + seeded data; user-service register/login/refresh/logout/me with cookie auth; product writes require `admin`. `docker compose up --build --watch` runs mongo + both services + Nginx gateway, all healthy, with hot reload. Everything goes through `localhost:8080`; direct service ports are closed. Both Postman collections green through the gateway). Step 9a–9d: web scaffold, axios api-client + dev proxy, products API layer, public catalog = active only (Postman green, incl. draft → 404 → publish). Step 9e: `RootLayout` (header + `<Outlet />` + `ScrollRestoration`), router, `ProductsPage` with `?page=` in the URL (parsed with `PaginationQuerySchema.shape.page.catch(1)`), feature components `ProductList` (loading/error/empty/data states), `ProductCard`, `ProductPagination` (Link-based, prefetch next page on hover); temporary `home-page.tsx` deleted. Step 9f: `/products/:id` → `ProductDetailPage` (validates `:id` with the shared `ObjectIdSchema`, invalid → 404 without an API call) + feature `ProductDetails` (loading/404/error/data) and `ProductGallery` (`key={id}` resets the selected image per product); detail query seeded from cached list pages (`initialData` + `initialDataUpdatedAt`, since the list returns full products); shared `components/not-found.tsx` used by the `"*"` route (inside `RootLayout`) and by API `404`s; QueryClient never retries 4xx; `discountPercent` moved to `features/products/utils/discount.ts`. Step 9g-1: shared error contract (`error.schema.ts` + `ItemResponse<T>` in shared-types; `@shopverse/errors` depends on shared-types for `FieldError[]`), `toFieldErrors` in both services' `validate.ts`, `sendError` with `requestId` in both error handlers, `requestId` in the gateway's JSON errors, web api-client uses the shared schema (`ApiError.requestId`). Checked with curl + logs lookup by requestId. Step 9g-2: `features/auth` (`authKeys`; `useMe` = `GET /users/me` with 401 → `null`, `staleTime: Infinity`; `useLogin`/`useRegister` write the returned user into the `me` cache with `setQueryData`; `useLogout` sets `me` = `null` then `resetQueries` for every non-auth query), `UserMenu` in the header (skeleton / Log in + Register links / name + Log out, `me.data ?? null` keeps the last good user on a failed refetch, logout errors shown). Current user lives in TanStack Query (server state), not Zustand (decided; stack line in section 2 updated). Step 9g-3: `/login` + `/register` pages, `LoginForm`/`RegisterForm` with React Hook Form + shared Zod schemas (user-friendly messages added to `user.schema.ts`), `confirmPassword` as a form-only field, `PasswordInput` with show/hide toggle, server errors mapped (`applyFieldErrors`, 409 → email, 401 → form-level). Step 9g-4: `?redirect=` back to the previous page, `GuestRoute` (logged-in users can't see login/register; also the single post-login redirect), `getSafeRedirect` (open-redirect protection), `src/config/paths.ts` for every route URL, `ACCESS_TOKEN_TTL_SECONDS` configurable via compose. Step 9h: axios response interceptor in `lib/api-client.ts`: on `401` → `POST /users/refresh` once (single-flight `refreshPromise`, since refresh tokens are single-use) → retry the original request once (`_retried`); `skipAuthRefresh` for login/register/refresh (401 = wrong credentials); refresh `401` → `onSessionExpired` (session over), refresh network/5xx → no logout, real error shown; `setSessionExpiredHandler` wired in `app/providers.tsx` to the auth feature's `handleSessionExpired` (clears only if a user was logged in); logout and expiry share `clearSession`. Verified with a fake-adapter script (3 parallel 401s → 1 refresh). Step 9i: `apps/web/Dockerfile` (Vite build → `nginx:1.28-alpine` runtime, 93.5 MB), `apps/web/nginx.conf` (SPA fallback, immutable `/assets/`, `no-cache` `index.html`, `/health`), `web` service in compose (no ports, healthcheck), gateway `location /` → `web` upstream. Checked: `/`, `/products/abc`, unknown paths → `index.html`; `/api/nope` → JSON 404; assets `immutable`; gateway logs show `upstream ...:80`.
  - Next: Phase 1 (Observability): Prometheus metrics in the services, Grafana dashboards, k6 load tests, scaling replicas behind Nginx. Plan the steps with the agent first.
- Notes / where I'm stuck:
  - Line endings: everything is LF (`.gitattributes` `* text=auto eol=lf`; old CRLF working files converted in 9g-4; `.vscode/settings.json` `"files.eol": "\n"` so the editor saves LF). Check: `git ls-files --eol | Select-String w/crlf` → nothing. Prettier `endOfLine: "lf"` in Step 10.
  - 9h design: the api-client never imports `queryClient` or the auth feature. It exposes `setSessionExpiredHandler()`, and `app/providers.tsx` wires it to the auth feature's `handleSessionExpired(queryClient)` (dependency inversion) → no circular import, `ApiError` stays in `api-client.ts`.
  - Known gap (multi-tab): two tabs refreshing at the same moment send the same single-use refresh token; the loser gets 401 and logs out although the other tab got a new session. Fix later with the Web Locks API (`navigator.locks`) or a short server-side grace period for the previous refresh token. Rare; revisit in Phase 12 (security hardening).
  - Unknown URLs are a "soft 404" (server returns 200 + `index.html`, the 404 exists only in React). Fine for an SPA.
  - Image sizes measured in 10e (see `docs/learnings/phase-0.md`, Step 7). Dev and runtime builds share the image name `shopverse-<svc>:latest`, so `docker compose -f docker-compose.yml build` overwrites the dev image; the next `docker compose up --build` rebuilds it. The base `docker-compose.yml` runs `NODE_ENV=production` (secure cookies → login doesn't work over plain http); use the default `docker compose up` (override) locally.
  - `app.set("trust proxy", ...)` is not set yet; services see the gateway's IP in `req.ip`. Needed before per-IP rate limiting (Phase 3).
  - Shared `packages/*` changes trigger a full image rebuild in dev (Compose Watch `rebuild`), not a hot reload. Race: the rebuild copies the files as they are when it starts, so service `src/` edits saved during the build end up stale in the new container (seen in 9g-1). After a change that touches `packages/` **and** service `src/`, restart `docker compose up --build --watch` once.
  - PowerShell 5.1: use `curl.exe` (plain `curl` is `Invoke-WebRequest`), and JSON bodies as `-d '{\"key\":\"value\"}'` (single quotes outside, `\"` inside).
  - Each service connects to Mongo as the root user (fine locally). Per-service Mongo users with access to only their own DB → Phase 12.
  - Refresh-token reuse detection (revoke all sessions when an already-used token comes back) is not implemented yet.
  - Only ONE `docker compose up --watch` at a time: starting a second `up` while the first still runs (another terminal) makes both recreate the same containers → `Error response from daemon: No such container: <id>`, leftover `<id>_shopverse-…` containers and `mongo` stuck in `Created` (seen after the logger fix). Fix: Ctrl+C the old session, `docker compose down` (keeps the `mongo_data` named volume; never `-v`), `docker compose up --build --watch`. Run follow-up commands (`logs`, curl) in a second terminal, never pasted after `up --watch`.
  - **Found in the M7 review (2026-12-18):** pino-http's default serializers log every request/response header, so `cookie` (access + refresh tokens), `authorization` (mobile Bearer, since M7) and `set-cookie` were in the service logs in plain text (seen in `docker compose logs`). Fix: `redact` paths `req.headers.authorization`, `req.headers.cookie`, `res.headers["set-cookie"]` (censor `[REDACTED]`) in `@shopverse/logger` (verified with pino + pino-http + Express). Fixed after M7 (`fix(logger): redact …`), checked: no tokens in `docker compose logs`, `[REDACTED]` lines present.
  - `services/product/src/category.model.ts` exists (used by the seed) but has no routes/controller/service/repository yet; add those files + `CategoryModel.init()` in `server.ts` when category endpoints are needed.
  - Known future gap: the seed writes directly to Mongo, so it bypasses event publishing → revisit in Phase 4/5 (reindex job / CDC).
