# Phase 1 — Observability

## Baseline: product list, before any optimization

`GET /api/products?page=1..50&limit=24` through the gateway, 10,000 products, one product-service container (dev stack), k6 for 20 s per row (10 s for 1 VU), no pause between requests. k6 runs on the same laptop as the servers.

| VUs | req/s | avg    | p95    | p99    | Errors |
| --- | ----- | ------ | ------ | ------ | ------ |
| 1   | 40    | 25 ms  | 38 ms  | 50 ms  | 0%     |
| 10  | 65    | 153 ms | 208 ms | 253 ms | 0%     |
| 50  | 67    | 739 ms | 1.08 s | 1.27 s | 0%     |
| 100 | 59    | 1.66 s | 2.31 s | 2.87 s | 0%     |
| 200 | 63    | 3.05 s | 3.76 s | 4.05 s | 0%     |

VU = virtual user: sends a request, waits for the answer, sends the next one. p95 = 95% of the requests were at least this fast.

CPU during a separate 100 VU run (average of 6 `docker stats` samples; 100% = one core, Docker has 12):

| Container       | CPU  |
| --------------- | ---- |
| mongo           | 881% |
| product-service | 101% |
| gateway         | 13%  |

## What I noticed

- The limit is about 65 requests per second. More users don't get more work done, they only wait longer.
- Average time ≈ users ÷ requests per second (50 ÷ 67 = 0.74 s).
- No request failed. The app is not broken, it is slow, so counting errors alone would have missed it.
- Our goal (p95 < 500 ms) breaks somewhere between 10 and 50 users.
- MongoDB does most of the work: almost 9 of the 12 cores, for a list of only 24 products.
- k6 and `docker stats` show THAT it is slow and WHO is busy, but not why, and the numbers are gone when the test ends. That is what metrics are for (next steps).

## Finding the limit with metrics (Step 1.5)

`pnpm load:ramp`, average per stage from Prometheus (approximate, 30 s windows):

| VUs | req/s | Request (avg) | MongoDB `find` (avg) |
| --- | ----- | ------------- | -------------------- |
| 1   | 27    | 28 ms         | 26 ms                |
| 10  | 56    | 149 ms        | 144 ms               |
| 50  | 59    | 772 ms        | 766 ms               |
| 100 | 59    | 1.65 s        | 1.57 s               |

`pnpm load:product-detail` (one product by id, 50 VUs): 275 req/s, `find` about 4 ms.

- The list is slow because of its query, not because MongoDB is slow: it reads all 10,000 products (`COLLSCAN`) to return 24.
- For one product, MongoDB is almost idle (52% CPU) and product-service is the busy one (112%, about one core).
- In that test users waited 180 ms, but product-service measured only 6 ms. Its timer starts when Node picks up the request, so waiting before that is invisible. The gateway log showed the full 180 ms.
