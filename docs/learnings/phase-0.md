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

| Products | Batch size | Time | Throughput |
| -------- | ---------- | ---- | ---------- |
| 10,000   | 1,000      | TODO s | TODO docs/s |

Verified in Mongo: 10,000 products, 16 categories, status split ~90/7/3, 0 products with `price > mrp`, only the `_id`, `sku`, `slug` indexes.

### What I learned

- **Batching.** One `create()` per product = 10,000 network round trips (slow). One giant `insertMany` = everything in memory at once (breaks at 1M, and MongoDB limits request size). Batches of ~1,000 are the middle ground. Batch size is a knob to measure, not a fixed rule.
- **Bulk loading is not user traffic.** The API is built for one request = one product. Real companies do imports, migrations and backfills with batch jobs that write to the database directly (or with a bulk endpoint), never with one API call per item. The "each service owns its DB" rule is about services at runtime, not about the owning team's own tooling.
- **Skipping the API also skips the business rules.** The Mongoose model checks types and enums, but not `price <= mrp` (that lives in the Zod schema and the service). A script that writes directly must enforce those rules itself.
- **Future problem I created on purpose:** writes that bypass the API also bypass any event publishing. When search-service (Phase 4) or Kafka events (Phase 5) arrive, seeded products won't be announced. Fixes to learn then: a **reindex/backfill job** and **CDC** (change streams / Debezium), which catches *every* write, including manual fixes in Compass.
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
- **Why two tokens.** A JWT can't be revoked, so the access token is short-lived (15 min) to limit damage if stolen. The refresh token is long-lived but stored in the database, so it *can* be revoked (logout).
- **The refresh token is a random string, not a JWT.** It's only ever checked against the database, so it doesn't need to carry data or be signed.
- **The refresh token is stored as a SHA-256 hash.** If the database leaks, the hashes can't be used as tokens. A fast hash is enough here, unlike passwords: the token is 256 random bits, so there's nothing for an attacker to guess.
- **Rotation.** Each refresh deletes the old token (`findOneAndDelete`, one atomic step, so it can't be used twice even by two simultaneous requests) and issues a new one. Not built yet: *reuse detection* (if an already-used token comes back, it was probably stolen, so revoke all of that user's sessions).
- **The role is re-read from the database on refresh**, so a role change (promotion, ban) takes effect within one access-token lifetime, at most 15 minutes.
- **TTL index.** MongoDB deletes expired refresh tokens by itself, but its cleanup job only runs about every 60 seconds, so the service still checks `expiresAt` itself.

**Cookies and CSRF**

- **Both tokens in httpOnly cookies.** JavaScript can't read them, so an XSS bug can't steal them. Trade-off: the frontend can't read the token either, so it learns who is logged in by calling `GET /api/users/me`.
- **Cookies bring a new risk: CSRF.** The browser attaches cookies automatically, even to requests triggered by another website. `SameSite=Strict` stops the browser from sending them on cross-site requests. It works without extra setup because the browser only ever talks to one origin, the gateway.
- **The cookie path limits where a cookie goes.** `refresh_token` uses `path=/api/users`, so it is never sent to product-service or any other service.
- **Cookies belong to the host, not the port.** A cookie set by `localhost:4001` is also sent to `localhost:4002`. That's why one Postman login works for both services in dev.
- **`clearCookie` needs the same `path`** as when the cookie was set, otherwise the browser treats it as a different cookie and keeps the old one.

**Security habits**

- **Same error for "unknown email" and "wrong password"**, and bcrypt still runs against a dummy hash when the email doesn't exist. Otherwise an attacker could discover registered emails from the message or the response time (*user enumeration*).
- **Never trust the role from the request.** Register always creates `customer` (Postman sends `"role": "admin"` on purpose and checks it's ignored). Admins come from a bootstrap script, like in real systems.
- **Auth runs before validation**, so anonymous callers get 401 and never see validation details about the endpoint.
- **401 vs 403:** 401 means "I don't know who you are" (missing, invalid or expired token). 403 means "I know who you are, but you're not allowed".
- **Pin the JWT algorithm** in `jwt.verify` (`algorithms: ["HS256"]`), so a forged token can't choose a weaker one. Then validate the claims with Zod: a valid signature doesn't guarantee the payload's shape.
- **HS256 vs RS256.** With HS256, every service holding the shared secret could also *create* tokens. With RS256/EdDSA, only user-service holds the private key and the other services only verify. HS256 is fine for now; revisit in Phase 12.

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
| product-service (`runtime`) | TODO   |

Measure the runtime image with `docker compose -f docker-compose.yml build product-service` and `docker images`. Also TODO: first build time vs a rebuild after changing only `src/`.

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
- **Start order.** `depends_on` alone only waits for the Mongo container to *start*. `condition: service_healthy` waits until Mongo answers its healthcheck, so `connectMongo()` doesn't fail on startup.
- **Healthchecks.** Docker calls `/health` every 10 s and marks the container healthy/unhealthy. My `/health` returns 503 when Mongo is down, so the status is honest. The gateway (Step 8) and Kubernetes (Phase 9) use this signal.
- **No secrets in images.** Images get pushed and shared, and anyone can read their layers. Config is passed at *run* time through compose `environment`. `${VAR:?msg}` fails fast if a variable is missing.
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
