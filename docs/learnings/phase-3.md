# Phase 3: Caching

## Step 3.2: Cache the total of the product list

Product list in the browser, 1M products, only a maximum price as filter:

| Request                         | Time   |
| ------------------------------- | ------ |
| First (Mongo counts)            | 1.95 s |
| Reload (total comes from Redis) | 0.12 s |
| After 60 s (key expired)        | 3.39 s |

- Cache-aside: look in Redis first. Not there? Ask Mongo and save the answer.
- TTL: Redis deletes the key after 60 s, so a total is never older than that.
- Every filter has its own key, like a query key in TanStack Query.
- TanStack Query caches for one browser, Redis for all users.
- Redis stores text: convert to a number, and check for `null`, because a
  total of 0 is a valid value.
- The price of a cache: the total can be up to 60 s old. Fine for a total,
  not fine for a payment.
- Still a problem: someone always gets the slow request after the expiry.
