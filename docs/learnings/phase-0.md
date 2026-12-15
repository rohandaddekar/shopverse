# Phase 0 — Foundation

## Step 4 — product-service

### What I built

Express 5 + TypeScript service with the 5-file pattern (routes → controller → service → repository → model), Zod validation middleware, a global error handler, and offset pagination. Verified with 18/18 Postman checks.

### What I learned

- **`mongoose.models.X ?? mongoose.model(...)` made the model `any`.** The `??` merges two types and TypeScript gives up. Using plain `mongoose.model("X", schema)` keeps the inferred types. Lesson: a "safe" pattern copied from a blog can silently remove type safety.
- **`unique: true` is not a validator, it's an index.** Mongoose builds it in the background at startup. When I dropped the collection while the app was running, the index disappeared and duplicate SKUs were accepted with no error. Fix: `await ProductModel.init()` in `server.ts`, so indexes are built (or startup fails) **before** serving traffic.
- **Pagination needs a unique tiebreaker.** Sorting only by `createdAt` lets documents with the same timestamp swap places between pages, so items repeat or disappear. Sorting by `{ createdAt: -1, _id: -1 }` gives a stable, total order.
- **The repository returns plain domain objects, not Mongoose documents.** `toProduct(row)` maps `_id → id`, `ObjectId → string`, `Date → ISO string`. The service layer never sees Mongoose, so it doesn't care which database is underneath.
- **If product-service moved to PostgreSQL:** only `product.model.ts` (schema → table definition) and `product.repository.ts` (queries + mapper) get rewritten, plus the connection in `infra/`. Routes, controller, service and the shared Zod types stay the same, because they only know the `Product` domain type. This is the whole point of the repository layer.

## Step 5 — Seed script

### What I built

`scripts/seed/seed-products.ts` (workspace package `@shopverse/seed`) seeds a 3-level category tree (16 categories, 12 leaves) and 10,000 products with Faker, inserted in batches of 1,000. Run with `pnpm seed:products [count] [--force]`.

### Measurement

| Products | Batch size | Time   | Throughput  |
| -------- | ---------- | ------ | ----------- |
| 10,000   | 1,000      | TODO s | TODO docs/s |

Verified in Mongo: 10,000 products, 16 categories, status split ~90/7/3, 0 products with `price > mrp`, only the `_id`, `sku`, `slug` indexes.

### What I learned

- **Batching.** One `create()` per product = 10,000 network round trips (slow). One giant `insertMany` = everything in memory at once (breaks at 1M, and MongoDB limits request size). Batches of ~1,000 are the middle ground. Batch size is a knob to measure, not a fixed rule.
- **Bulk loading is not user traffic.** The API is built for one request = one product. Real companies do imports, migrations and backfills with batch jobs that write to the database directly (or with a bulk endpoint), never with one API call per item. The "each service owns its DB" rule is about services at runtime, not about the owning team's own tooling.
- **Skipping the API also skips the business rules.** The Mongoose model checks types and enums, but not `price <= mrp` (that lives in the Zod schema and the service). A script that writes directly must enforce those rules itself.
- **Future problem I created on purpose:** writes that bypass the API also bypass any event publishing. When search-service (Phase 4) or Kafka events (Phase 5) arrive, seeded products won't be announced. Fixes to learn then: a **reindex/backfill job** and **CDC** (change streams / Debezium), which catches _every_ write, including manual fixes in Compass.
- **Reproducible data.** `faker.seed(42)` gives the same data on every run, so before/after measurements in later phases compare like with like. Faker repeats titles at this volume, so unique fields (`sku`, `slug`) get a counter suffix instead of relying on randomness.
- **Re-runnable scripts.** `deleteMany({})` (not `drop()`) clears the data but keeps the unique indexes, the same trap as Step 4. `drop()` is faster at 1M rows: a trade-off to measure in Phase 2.
- **Destructive scripts need a safety guard.** The script refuses to wipe a database whose host isn't local unless `--force` is passed. It checks the actual hostname (where the data goes), not a `NODE_ENV` label someone has to set correctly.
- **Monorepo gotcha: two copies of a library.** The script imports the model from `services/product`, so the model uses that folder's mongoose. If the script's own mongoose version differs, the model sits on an unconnected instance and inserts hang ("buffering timed out"). Fix: **pnpm catalog**, one version declared in `pnpm-workspace.yaml`, and `"catalog:"` in every package.
- **Category tree storage.** Each category stores `parentId` (direct parent) and `path` (`footwear/shoes/running`). The path lets one prefix query find a whole subtree. Parents must be inserted before children, since children need the parent's `_id` and path.

## Step 6 — user-service and authentication

### What I built

- **user-service** (port 4001, `users_db`): `POST /api/users/register`, `/login`, `/refresh`, `/logout` and `GET /api/users/me`. Same internal structure as product-service, plus `refresh-token.model.ts` and `refresh-token.repository.ts`.
- **`@shopverse/errors`**: shared `AppError` classes, including the new `UnauthorizedError` (401) and `ForbiddenError` (403).
- **`@shopverse/auth-middleware`**: `requireAuth`, `requireRole(...)`, `getAuth(res)` and the cookie names.
- **product-service**: create, update and delete now require the `admin` role; reads stay public.
- **`pnpm seed:admin`**: creates the admin user, because nobody can register as admin through the API.

Verified with two Postman collections: anonymous → **401**, customer → **403**, admin → **201**. Refresh rotates the token, and after logout both `/me` and `/refresh` return 401.

### How the auth flow works

```
login ──► user-service checks the password (bcrypt) and sets 2 httpOnly cookies
            access_token   JWT, 15 min, path=/          → sent on every request
            refresh_token  random, 7 days, path=/api/users → only reaches user-service

request ──► product-service: auth-middleware verifies the JWT signature with the
            shared secret → knows userId + role without calling user-service

15 min later ──► POST /api/users/refresh → old refresh token deleted, new pair issued
```

### What I learned

**Passwords and tokens**

- **Passwords need a slow hash.** SHA-256 is built to be fast, so a GPU can test billions of guesses per second against a leaked database. bcrypt is deliberately slow (cost 12 ≈ 250 ms) and adds a random salt per password. Alternatives: argon2id (OWASP's current first choice), scrypt. I used `bcryptjs` (pure JS) instead of `bcrypt` (native C++) to avoid build problems in Alpine Docker images.
- **bcrypt only reads the first 72 bytes** of a password, so `RegisterSchema` caps the password at 72.
- **A JWT is signed, not encrypted.** Anyone can decode and read the payload; nobody can change it without the secret. Never put secrets in it, only `{ sub: userId, role }`.
- **Why two tokens.** A JWT can't be revoked, so the access token is short-lived (15 min) to limit damage if stolen. The refresh token is long-lived but stored in the database, so it _can_ be revoked (logout).
- **The refresh token is a random string, not a JWT.** It's only ever checked against the database, so it doesn't need to carry data or be signed.
- **The refresh token is stored as a SHA-256 hash.** If the database leaks, the hashes can't be used as tokens. A fast hash is enough here, unlike passwords: the token is 256 random bits, so there's nothing for an attacker to guess.
- **Rotation.** Each refresh deletes the old token (`findOneAndDelete`, one atomic step, so it can't be used twice even by two simultaneous requests) and issues a new one. Not built yet: _reuse detection_ (if an already-used token comes back, it was probably stolen, so revoke all of that user's sessions).
- **The role is re-read from the database on refresh**, so a role change (promotion, ban) takes effect within one access-token lifetime, at most 15 minutes.
- **TTL index.** MongoDB deletes expired refresh tokens by itself, but its cleanup job only runs about every 60 seconds, so the service still checks `expiresAt` itself.

**Cookies and CSRF**

- **Both tokens in httpOnly cookies.** JavaScript can't read them, so an XSS bug can't steal them. Trade-off: the frontend can't read the token either, so it learns who is logged in by calling `GET /api/users/me`.
- **Cookies bring a new risk: CSRF.** The browser attaches cookies automatically, even to requests triggered by another website. `SameSite=Strict` stops the browser from sending them on cross-site requests. It works without extra setup because the browser only ever talks to one origin, the gateway.
- **The cookie path limits where a cookie goes.** `refresh_token` uses `path=/api/users`, so it is never sent to product-service or any other service.
- **Cookies belong to the host, not the port.** A cookie set by `localhost:4001` is also sent to `localhost:4002`. That's why one Postman login works for both services in dev.
- **`clearCookie` needs the same `path`** as when the cookie was set, otherwise the browser treats it as a different cookie and keeps the old one.

**Security habits**

- **Same error for "unknown email" and "wrong password"**, and bcrypt still runs against a dummy hash when the email doesn't exist. Otherwise an attacker could discover registered emails from the message or the response time (_user enumeration_).
- **Never trust the role from the request.** Register always creates `customer` (Postman sends `"role": "admin"` on purpose and checks it's ignored). Admins come from a bootstrap script, like in real systems.
- **Auth runs before validation**, so anonymous callers get 401 and never see validation details about the endpoint.
- **401 vs 403:** 401 means "I don't know who you are" (missing, invalid or expired token). 403 means "I know who you are, but you're not allowed".
- **Pin the JWT algorithm** in `jwt.verify` (`algorithms: ["HS256"]`), so a forged token can't choose a weaker one. Then validate the claims with Zod: a valid signature doesn't guarantee the payload's shape.
- **HS256 vs RS256.** With HS256, every service holding the shared secret could also _create_ tokens. With RS256/EdDSA, only user-service holds the private key and the other services only verify. HS256 is fine for now; revisit in Phase 12.

**Architecture and code structure**

- **Services verify tokens locally.** product-service never calls user-service to check a token, so user-service being slow or down doesn't break product reads or writes for users who are already logged in.
- **Layer boundaries for auth.** The service returns tokens; only the controller knows they travel as cookies. Switching to headers later would change only the controller.
- **`select: false` on `passwordHash`** means normal queries never return it. Only `findUserCredentialsByEmail` asks for it with `+passwordHash`, and the mapper never copies it to `PublicUser`.
- **Shared error classes.** `auth-middleware` throws `UnauthorizedError`, and every service's error handler must recognize it with `instanceof`. So the error classes moved to `@shopverse/errors` instead of being copied into each service.
- **Rule of three.** `validate.ts` and `error-handler.ts` are now copied in two services. Copy once; move to a shared package when the third copy appears (cart-service, Phase 3). Sharing code too early creates the wrong abstraction.

### Problems I hit (and why)

- **TS2883 "inferred type cannot be named … not portable".** Shared packages emit `.d.ts` files. The inferred return type of `createAuthMiddleware` pulled in `ParamsDictionary` / `ParsedQs` from deep inside pnpm's store, which can't be written as an import path. Fix: an explicit return type (`AuthMiddleware`). Habit: annotate exported functions in shared libraries.
- **`ERR_MODULE_NOT_FOUND` for `src/server.ts`.** The file was created in the service root. `typecheck` didn't catch it because tsconfig only includes `src/`. Node failed only when running it.
- **MongoDB "Authentication failed".** The new `.env` still had `change-me` from `.env.example`. Fail-fast startup made it obvious immediately.
- **Admin login 401, then product create 403.** The Postman `adminPassword` variable didn't match `ADMIN_PASSWORD` in the seed's `.env`. The 403 was correct behaviour: Postman was still sending the customer's cookie from the previous request. Fix: real password in Postman's **Current value** (stays local), placeholder in **Initial value** (committed).

### Open questions to answer

- Why does it make sense that registering also logs the user in?
- An admin is demoted in the database. How long can they still create products, and why?
- What would change if the refresh token were sent in the JSON body and stored in `localStorage`?

## Step 7 — Dockerize services

### What I built

- A multi-stage `Dockerfile` for user-service and product-service (same template): `base` → `build` → `dev` → `runtime`.
- `.dockerignore` at the repo root (no `node_modules`, `dist`, `.git` or `.env` files go into the build).
- Both services added to `docker-compose.yml` with `depends_on: mongo (service_healthy)`, a `/health` healthcheck and `restart: unless-stopped`.
- `docker-compose.override.yml` for local dev: `dev` stage + Compose Watch for hot reload.
- `"files": ["dist"]` in every workspace package and service, and `JWT_ACCESS_SECRET` defined once in the root `.env`.

Verified: `docker compose ps` shows mongo, user-service and product-service all `healthy`; both Postman collections pass; saving `server.ts` restarts the app inside the container; `docker compose stop` takes ~0.4 s (SIGTERM handled, no 10 s kill).

### Measurement

| Image                       | Size   |
| --------------------------- | ------ |
| product-service (`dev`)     | 508 MB |
| user-service (`dev`)        | 509 MB |
| product-service (`runtime`) | 274 MB |
| user-service (`runtime`)    | 275 MB |

Measured in 10e (Docker 29, after Step 10's dev dependencies; the `dev` images had grown to 884 MB by then). Built with `docker compose -f docker-compose.yml build` (no override → the default `runtime` stage).

- **Runtime is ~3x smaller than dev.** Of the 274 MB, only **31 MB** is our layer (`COPY /prod/product`: `dist/` + production `node_modules`, `docker history`). The rest is the `node:22-alpine` base, shared by both services on disk.
- **Rebuild after changing only `src/`: 31 s.** `COPY package.json pnpm-lock.yaml pnpm-workspace.yaml` and `pnpm fetch` are `CACHED`. Slowest step left: `pnpm deploy` (17 s).
- **Rebuild after changing the root `package.json` (even just a script): 76 s.** It's copied before `pnpm fetch`, so the fetch layer is invalidated and re-runs (38 s). Layer order in practice: whatever is copied early must change rarely.

### How a request reaches Mongo now

```
Windows (Postman / curl.exe)
   │ localhost:4002   (published port, temporary until Step 8)
   ▼
┌──────────── Docker network "shopverse_default" ─────────────┐
│  product-service ──► mongo:27017   (service name = hostname)│
│  user-service    ──► mongo:27017                            │
└─────────────────────────────────────────────────────────────┘
```

### What I learned

**Images and stages**

- **Image vs container.** An image is a frozen package (OS + Node + my code + dependencies), like a `dist` folder that also contains Node. A container is a running copy of it.
- **Multi-stage build.** The `build` stage has every tool (TypeScript, esbuild, turbo, devDependencies). The `runtime` stage starts again from a clean `node:22-alpine` and copies in only the result. Build tools and source code never ship: smaller image, less to attack.
- **Layer cache = order matters.** Docker reuses a step only if everything before it is unchanged. `COPY` the lockfile → `pnpm fetch` → **then** `COPY . .`. Code changes all the time, the lockfile rarely, so a code change doesn't re-download dependencies.
- **`pnpm fetch` + `pnpm install --offline`.** Fetch downloads packages using only the lockfile (cacheable); install then links them from the local store without network.
- **`--frozen-lockfile`.** Install exactly what the lockfile says, and fail if it's out of date. Same versions on every machine and in CI.
- **`pnpm deploy --prod`.** Builds a standalone folder for one service: its `package.json`, `dist`, and only production `node_modules`, with shared `@shopverse/*` packages copied in (not symlinked). Needed because esbuild uses `--packages=external`, so the bundle still `import`s express, mongoose and the shared packages at runtime.
- **`"files": ["dist"]`.** `pnpm deploy` picks files like `npm publish`. Without a `files` list it can follow `.gitignore`, which excludes `dist` → "Cannot find module" in the container.

**Monorepo specifics**

- **The build context is the repo root**, not the service folder. The service needs `packages/*`, `pnpm-lock.yaml` and the catalog in `pnpm-workspace.yaml`, and Docker can't see files outside the context.
- **corepack** reads `"packageManager": "pnpm@10.28.1"` from the root `package.json`, so the container uses the same pnpm version as my laptop.
- **Windows `node_modules` must never enter a Linux image.** Packages like esbuild and turbo ship OS-specific binaries. `.dockerignore` keeps them out; the container installs its own.

**Running in containers**

- **`localhost` inside a container means that container.** Containers on the compose network reach each other by service name (`mongo:27017`). My laptop reaches Mongo through the published port (`localhost:27017`): same database, different route.
- **Start order.** `depends_on` alone only waits for the Mongo container to _start_. `condition: service_healthy` waits until Mongo answers its healthcheck, so `connectMongo()` doesn't fail on startup.
- **Healthchecks.** Docker calls `/health` every 10 s and marks the container healthy/unhealthy. My `/health` returns 503 when Mongo is down, so the status is honest. The gateway (Step 8) and Kubernetes (Phase 9) use this signal.
- **No secrets in images.** Images get pushed and shared, and anyone can read their layers. Config is passed at _run_ time through compose `environment`. `${VAR:?msg}` fails fast if a variable is missing.
- **One shared secret, one place.** `JWT_ACCESS_SECRET` lives once in the root `.env`; compose passes it to both services, so signing and verifying can't drift apart.
- **Signals and PID 1.** `docker stop` sends SIGTERM to the main process, waits 10 s, then SIGKILLs it. `CMD ["node", ...]` makes node the main process so my graceful shutdown runs. `CMD pnpm start` would put pnpm in between, and it may not pass the signal on.
- **Non-root user.** `USER node` in the runtime stage: if the app is ever exploited, the attacker doesn't get root inside the container.
- **Base + override compose files.** `docker compose up` auto-merges `docker-compose.override.yml` (dev mode). `docker compose -f docker-compose.yml up` uses only the base file (prod-like). One base, small dev layer on top.
- **Hot reload in Docker on Windows.** A bind mount from a Windows drive often doesn't deliver file-change events to Linux, so `tsx watch` never notices. Compose Watch (`develop.watch`, `action: sync`) watches on Windows and copies changed files into the container. Only the Node process restarts, not the container.

### Problems I hit (and why)

- **`curl localhost:4001/health` → "The URI prefix is not recognized".** In Windows PowerShell 5.1, `curl` is an alias for `Invoke-WebRequest`, which needs `http://`. Fix: `curl.exe http://localhost:4001/health` (the real curl) or `Invoke-RestMethod`.
- **Prod-like mode sets `secure` cookies** (`NODE_ENV=production`), which need HTTPS, so cookie login over plain `http://localhost` may not work there. Dev mode sets `NODE_ENV=development`.

### Open questions to answer

- Why does `pnpm fetch` come before `COPY . .`? What happens to rebuild time if they're swapped?
- Why does the runtime stage start from a fresh `node:22-alpine` instead of `FROM build`?
- Why `CMD ["node", "dist/server.js"]` and not `CMD ["pnpm", "start"]`?

## Step 8 — API gateway (Nginx)

### What I built

- `apps/gateway/nginx.conf` + `apps/gateway/Dockerfile` (`nginx:1.28-alpine` + my config).
- `gateway` service in `docker-compose.yml`: the **only** published port (`127.0.0.1:8080:80`), starts after both services are healthy, own healthcheck.
- Removed `ports:` from user-service and product-service. Mongo keeps `127.0.0.1:27017` (Compass, seed scripts).
- Compose Watch `rebuild` for `apps/gateway` (nginx reads its config only at startup).
- Postman collections now use `http://localhost:8080` for every request.

Verified: 4 containers healthy; both Postman collections green through `:8080`; `localhost:4001` / `4002` refuse connections; `docker compose exec gateway wget -qO- http://product-service:4002/health` still works inside the network.

| Request                            | Answered by     | Result                      |
| ---------------------------------- | --------------- | --------------------------- |
| `GET /api/products?limit=1`        | product-service | 200                         |
| `GET /api/users/me` (no cookie)    | user-service    | 401 `UNAUTHORIZED`          |
| `GET /api/orders`                  | gateway         | 404 `NOT_FOUND`             |
| `GET /health`                      | gateway         | 200 `{"service":"gateway"}` |
| product-service stopped            | gateway         | 503 `SERVICE_UNAVAILABLE`   |
| product-service recreated (new IP) | product-service | 200, no gateway restart     |

### How a request flows now

```
Browser / Postman
   │ localhost:8080            (the only public door)
   ▼
gateway (nginx) ── adds X-Request-Id, X-Forwarded-For, X-Forwarded-Proto
   │  /api/users/*    → user_service    → user-service:4001
   │  /api/products/* → product_service → product-service:4002
   │  /api/<other>    → 404 JSON (gateway)
   │  /health         → gateway's own health
   ▼
services ──► mongo:27017
(no public ports: only reachable inside the Docker network)
```

### What I learned

**Why a gateway**

- **One door.** The browser only knows `localhost:8080`. Services can move, split or scale behind it without the frontend changing.
- **Same origin.** In Step 9 the React app is also served from `:8080`, so there's no CORS setup, and my `SameSite=Strict` cookies just work.
- **Services are hidden.** Nobody can call a service directly and skip what the gateway enforces later (rate limiting in Phase 3, security headers and TLS in Phase 12).
- **Alternatives.** Traefik (routes discovered from Docker/K8s labels), Kong (Nginx + plugins for auth/rate limits), Envoy (service mesh), managed cloud gateways (AWS API Gateway), or a Node proxy (slower, and one more service to maintain). Nginx: simple, very fast, the industry default.

**Nginx config**

- **Structure.** Nested blocks: `events {}`, `http { upstream {} server { location {} } }`. Every directive ends with `;`.
- **`upstream`** = a named group of servers for one service. Phase 1: more `server` lines = load balancing across replicas.
- **Location matching.** `location = /x` is an exact match and wins immediately; otherwise the **longest matching prefix** wins (`/api/products/5` → `/api/products`, not `/api/` or `/`).
- **The `proxy_pass` trailing-slash trap.** `proxy_pass http://product_service;` forwards the URI unchanged (`/api/products/5`). `proxy_pass http://product_service/;` cuts off the matched prefix (→ `/5`), and Express would return 404. My routers are mounted at `/api/...`, so: no slash.
- **The location trailing-slash trap.** `location /api/products/` does **not** match `/api/products?page=2`; nginx answers with a **301 redirect**, and browsers turn a redirected POST into a GET. `location /api/products` (no slash) matches both.
- **`proxy_set_header` inheritance.** Headers set in `server {}` are inherited by locations only if the location sets **none** of its own. All or nothing.
- **Forwarded headers.** Services now see every request coming from the gateway's IP (`172.19.0.x`). The real client IP travels in `X-Forwarded-For`. Express ignores it unless `app.set("trust proxy", ...)` is set (anyone could send a fake one). Needed before per-IP rate limiting in Phase 3, otherwise every user shares one limit.
- **One request id end to end.** The gateway sets `X-Request-Id: $request_id`, and pino-http's `genReqId` reuses an incoming id. The same 32-hex id appears in the gateway access log and the service log. This is the start of distributed tracing (OpenTelemetry, Phase 12).
- **JSON access logs.** `log_format ... escape=json` to stdout, same style as Pino. `durationSec` (total) vs `upstreamDurationSec` (service only): the difference is the gateway's overhead. To measure in Phase 1.
- **Consistent errors.** `error_page 502 503 504 = @service_unavailable` returns my `{ error: { code, message } }` shape instead of nginx's HTML page. It only applies to errors nginx creates; a service's own 503 passes through.
- **`server_tokens off`** hides the nginx version, so attackers can't look up known bugs for it.

**Nginx in Docker**

- **DNS is looked up once by default.** Nginx resolves `product-service` → IP at startup and keeps that IP forever. When Compose Watch recreates a container, it can get a new IP → 502 until nginx restarts. Fix: `resolver 127.0.0.11` (Docker's DNS) + `zone` + `server product-service:4002 resolve`. Free since nginx 1.27.3, so the image is pinned to `1.28-alpine`.
- **`daemon off`.** The official image runs `nginx -g "daemon off;"`, so nginx stays in the foreground as PID 1 and receives SIGTERM, the same lesson as `node` in Step 7.
- **Config changes need a restart.** Nginx doesn't watch files, so Compose Watch uses `rebuild` for `apps/gateway`, not `sync`. A broken config makes the container exit; `docker compose logs gateway` shows the exact line.
- **Build context per need.** The gateway needs nothing from the monorepo, so its context is `./apps/gateway`, not the repo root.

**Health checks are internal**

- After removing service ports, Postman's `01 Health` hit the **gateway's** `/health` and failed (no `mongo` field). That's the point of the step: from outside, only the gateway is visible.
- Service `/health` endpoints are for the infrastructure (Docker healthchecks now, Kubernetes probes in Phase 9), which checks containers from inside the network. Routing them publicly would show attackers internals like "mongo is down". Postman now checks the gateway's health; `docker compose ps` shows each service's health.

### Problems I hit (and why)

- **`01 Health` failed: expected `'gateway'` to equal `'user-service'`.** `{{host}}/health` now matches the gateway's own `location = /health`. Fix: the test checks the gateway.
- **Admin login 401, then create product 403 (again).** Updating the collection reset `adminPassword`'s **Current value** to the placeholder. The 364 ms response time proved the request reached user-service (bcrypt ran) and the gateway was fine. The 403 was correct: Postman still held the customer's cookie. Fix: real `ADMIN_PASSWORD` from `scripts/seed/.env` in the Current value. Debug tools: hover `{{adminPassword}}` to see the value and scope; the Postman Console shows the exact request body. Better long-term: keep `host` and secrets in a Postman **Environment**, which survives collection re-imports.

### Open questions to answer

- In the access log, `durationSec` and `upstreamDurationSec` were both `0.019`. What does that say about the gateway's overhead?
- Why does `proxy_pass http://product_service/;` (with a slash) break every product route?
- Why is it a problem if all users appear to come from one IP once rate limiting arrives?

## Step 9 — Frontend (React + Vite)

### What I built

- `apps/web`: React + TypeScript + Vite, Tailwind + shadcn/ui, TanStack Query, React Router, React Hook Form + the shared Zod schemas.
- Feature-based structure (`features/products`, `features/auth`), each with `api/` (query keys, fetchers, hooks), `components/` and a public `index.ts`. Thin `pages/`, app shell in `app/`, every URL in `config/paths.ts`.
- Pages: product list (pagination in the URL `?page=`), product detail (+ 404 page), login, register. `UserMenu` in the header.
- `lib/api-client.ts`: the only place that does HTTP (axios), turns every failure into `ApiError`, and handles `401 → refresh → retry`.
- Shared error contract in `@shopverse/shared-types`, used by both services, the gateway and the web app: `{ error: { code, message, details?, requestId } }`.
- `apps/web/Dockerfile` (Vite build → `nginx:1.28-alpine`) and the gateway's `location /` → `web`. The whole app now runs at `localhost:8080`.

Verified: browse 10k products, page through them, open a product, register, log in, log out, all through `localhost:8080`. The refresh flow was checked with a 120 s access token (and later with an automated test, Step 10d).

### Measurement

| Image                  | Size    |
| ---------------------- | ------- |
| web (`runtime`, nginx) | 93.5 MB |
| gateway (`nginx:1.28`) | 92.5 MB |

The web image contains no Node at all, only nginx + the built `dist/` (a few hundred KB of JS/CSS).

### How a page load works now

```
Browser ── localhost:8080 ──► gateway (nginx)
   │                            ├── /api/users/*    → user-service
   │                            ├── /api/products/* → product-service
   │                            └── /*              → web (nginx: index.html + /assets/*)
   │
   └─ React app → apiClient.get("/products") → same origin "/api/..." → cookies sent automatically
```

### What I learned

**Structure**

- **Group by feature, not by layer.** Everything about auth lives in `features/auth`. Deleting or changing a feature touches one folder. Imports only flow one way (`lib/components → features → pages → app`), and other code uses a feature only through its `index.ts`.
- **Server state is not client state.** Products and even the current user (`useMe`) are data owned by a server, so TanStack Query holds them (caching, refetching, loading/error states). Zustand is only for UI state no server knows about. Putting the user in Zustand would mean syncing two copies of the truth by hand.
- **Query key factories** (`productKeys.list(params)`, `productKeys.detail(id)`) make invalidation and prefetching predictable. The detail page is seeded from cached list pages (`initialData`), so opening a product from the list is instant.
- **Pages are thin.** They read URL params, validate them with the shared schema (an invalid `:id` → 404 without an API call), and compose feature components.

**API contract**

- **The HTTP status is the source of truth.** No `success: true` flag, no success `message`. A single error shape everywhere, validated on the client with the same Zod schema, so a proxy's HTML error page becomes a clean `HTTP_ERROR` instead of a crash.
- **`requestId` in every error.** The gateway creates it, the services log it, and the UI can show it. A user reporting "ref abc-123" leads straight to the exact log lines.
- **Validation messages live in the shared schema**, so the form and the API say the same thing. Server `details` are mapped back onto form fields (`applyFieldErrors`).

**Auth in the browser**

- **Tokens in httpOnly cookies**, never in `localStorage`: JavaScript (and an XSS bug) can't read them. `sameSite: "strict"` blocks CSRF, which only works because the browser talks to **one origin** (the gateway, or the Vite dev proxy in dev).
- **401 → refresh → retry, single flight.** Refresh tokens are single-use (rotated), so 3 parallel 401s must share **one** refresh promise. Otherwise the 2nd and 3rd send an already-used token and the user is logged out.
- **Only a refresh 401 ends the session.** A 5xx or network error on refresh means "we don't know", so the user stays logged in and sees the real error.
- **Dependency inversion.** `lib/api-client.ts` must not import the auth feature, so it exposes `setSessionExpiredHandler()` and `app/providers.tsx` plugs the auth feature in. No circular imports.
- **`?redirect=` is untrusted input.** `getSafeRedirect` only allows same-origin paths (`//evil.com`, `/\evil.com` → `/`). Otherwise the login page becomes an open redirect for phishing.
- **One place redirects after login** (`GuestRoute`), not every form. Logged-in users can't see `/login` or `/register`.

**Serving an SPA**

- **Hashed assets are cached forever** (`/assets/*` → `immutable`, 1 year), `index.html` is `no-cache`. A new deploy changes the file names, so users get new code on the next page load without stale-cache bugs.
- **SPA fallback** (`try_files $uri /index.html`): every unknown path returns `index.html` and React Router decides. That makes unknown URLs a "soft 404" (HTTP 200). Fine for an SPA; missing `/assets/*` still return a real 404.
- **Dev loop vs Docker.** `pnpm dev:web` (Vite, HMR, `/api` proxied to the gateway) for daily work; `localhost:8080` serves the built app and only changes on rebuild.

### Problems I hit (and why)

- **Stale code in a container after editing `packages/` and `src/` together.** A shared-package change triggers a full image rebuild; files saved during the rebuild were not in the new image. Fix: restart `docker compose up --build --watch` after such changes.
- **CRLF line endings** from Windows broke diffs and later Prettier. Fix: `.gitattributes` `eol=lf`, VS Code `files.eol`, one conversion commit.
- **Strict error parsing:** a gateway error without `requestId` became `HTTP_ERROR`. Fix: the gateway's JSON errors include `requestId` too. Lesson: check `error.status` when the status is enough.

### Open questions to answer

- Two tabs refresh at the same moment with the same single-use refresh token: one tab gets logged out. Web Locks API in the browser, or a short grace period on the server: which is better, and why?
- Why does putting the current user in TanStack Query instead of Zustand make logout simpler?

## Step 10 — Tooling and tests

### What I built

- **10a Prettier**: explicit `.prettierrc.json`, pinned exact version, `.editorconfig`, format-on-save, one formatting commit for the whole repo.
- **10b ESLint**: one root flat config for the monorepo, rules in `packages/eslint-config` (`createConfig`). Type-aware typescript-eslint, `import-x/order` (packages → `@/` → relative, autofix), and the web app's one-way import + feature boundary rules via `no-restricted-imports`.
- **10c product-service tests**: 18 Vitest + Supertest integration tests against a real `mongod` from mongodb-memory-server.
- **10d web tests**: 5 Vitest + MSW tests for the api-client refresh flow.
- Root scripts: `pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm test`, `pnpm test:product`, `pnpm test:web`, and `pnpm check` (all four in one).

### Measurement

| What                                 | Result                             |
| ------------------------------------ | ---------------------------------- |
| First full `pnpm lint` (no cache)    | ~80 s – 2 m 47 s                   |
| Cached `pnpm lint`                   | a few seconds                      |
| product-service tests (18)           | ~6 s (incl. starting `mongod`)     |
| web tests (5)                        | ~3.5 s (mostly jsdom startup)      |
| `mongod` binary download (first run) | 740 MB, once, cached in `~/.cache` |

### What I learned

**Tooling**

- **Prettier formats, ESLint finds bugs.** `eslint-config-prettier` turns off every ESLint rule that fights Prettier, so the two never disagree.
- **Type-aware lint catches real bugs that `tsc` doesn't.** It found 7: an `async` callback passed where `void` was expected (`server.close(async …)` → an unhandled rejection on shutdown), `String(req.id)` on a value that could be an object (`"[object Object]"`), a magic number compared with an enum, member access on `any`.
- **TypeScript 7 is the Go compiler and has no JS API**, which typescript-eslint needs. So `packages/eslint-config` installs TypeScript 6 (`@typescript/typescript6`) next to typescript-eslint. pnpm resolves a peer dependency from the package that installs it; `overrides` / `packageExtensions` did not change that. Remove the workaround when typescript-eslint supports TS 7.
- **The editor caches config.** After changing `packages/eslint-config`, VS Code kept showing old errors until "ESLint: Restart ESLint Server". `pnpm lint` is the source of truth.
- **pnpm rewrites `pnpm-workspace.yaml`** on `pnpm add …@catalog:` (sorted, single quotes), so run `pnpm format` afterwards.

**Backend tests**

- **Integration tests through HTTP, real database, no mocks of our own layers.** Supertest calls `createApp()` without a port; the request goes routes → controller → service → repository → `mongod`. Most bugs live _between_ layers, which mocks hide.
- **The tests found 2 real bugs on the first run:**
  - Mongoose's `minimize` option (on by default) removes empty objects on save, so `attributes: {}` was never stored and the API returned products **without** `attributes`, although the `Product` type says it's always there. An `as Record<string, unknown>` cast in the mapper hid it from TypeScript. Fix: `minimize: false` + `?? {}` in the mapper for documents already stored. **A type cast silences the type checker; it doesn't make the data right.**
  - `findOneAndUpdate({ new: true })` is deprecated in Mongoose 9 (`returnDocument: "after"`). The warning only showed up in the test output.
- **Env is read at import time.** `config/env.ts` parses `process.env` when first imported, so `tests/setup-env.ts` (a separate setup file, run first) sets the values before any `@/` module loads. ES module imports are hoisted, so setting them in the same file would be too late.
- **Parallel test files need isolated data:** one database per worker (`VITEST_POOL_ID`), emptied `beforeEach`. Indexes are built once (`Model.init()`), so the 409 duplicate test works.
- **Arrange through the model, act through HTTP.** A GET test inserts directly into the DB, so it doesn't fail because POST is broken.

**Frontend tests**

- **Mock the network, not the library.** MSW answers the HTTP requests; the real axios instance and interceptor run. `vi.mock("axios")` would skip the very code under test, and axios-mock-adapter would tie the tests to axios.
- **Mutation check:** I broke single flight on purpose (`??=` → `=`) and the test failed with "expected 3 to be 1". A test you have never seen fail might not test anything.
- **Libraries change between majors:** MSW 3 renamed `onUnhandledRequest` to `onUnhandledFrame`; the type checker caught it.

### Problems I hit (and why)

- **ESLint `no-unsafe-*` errors in test files:** Supertest's `res.body` is `any`. Asserting on it is the whole point of the test, so these rules are turned off for test files only.
- **`Failed to resolve entry for package "@shopverse/logger"`** when running Vitest directly in a fresh clone: shared packages weren't built. `pnpm test:product` goes through turbo, which builds them first (`dependsOn: ["^build"]`).
- **One error-handler fix applied to only one service.** `error-handler.ts` is copied in two services; the lint caught the missed copy. Another argument for the rule of three (shared package in Phase 3).

### Open questions to answer

- When is a data migration better than a fallback in the mapper (`?? {}`)? What's the risk of a migration on 1M products (Phase 2)?
- Why do the pre-commit hook (if any) and CI run different checks?
- Which of these tests would still catch the `minimize` bug if the repository were mocked?

## Phase 0 — done

`docker compose up` starts mongo, user-service, product-service, web and the gateway. At `localhost:8080` a user can register, log in and browse 10,000 products; every request goes through the gateway to separate services, each with its own database.

Next: **Phase 1 — Observability.** Prometheus + Grafana + k6: put load on this system and measure where it breaks.
