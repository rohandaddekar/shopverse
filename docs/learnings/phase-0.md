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
