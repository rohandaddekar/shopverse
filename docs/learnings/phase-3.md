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

## Step 3.3: Cache the product detail

What a customer sees after an admin changes the price:

| Cache                              | Price after a reload             |
| ---------------------------------- | -------------------------------- |
| Only a TTL (5 minutes)             | The old one, for up to 5 minutes |
| TTL + delete the key on every edit | The new one, at once             |

- Invalidation: when the data changes, delete its key. The next request reads
  the database and fills the cache again.
- Change the database first, then delete the key. The other way round, a
  request in between puts the old product back into the cache.
- The TTL stays as a safety net: the seed script writes to Mongo directly, so
  the service never hears about that change.
- Delete the key instead of writing the new product into it: with two edits
  at the same time, the older one could be written last and stay.
- Admin code reads the database, never the cache. Drafts are never cached.
- Not every old value is a problem: a total may be 60 s old, a price may not.

## Step 3.4: Cache stampede

Six requests for the same total at the same moment, nothing in the cache, 1M
products, only a maximum price as filter:

| Code                   | Time of every request |
| ---------------------- | --------------------- |
| Every request counts   | 3.6 to 3.8 s          |
| Single-flight: 1 count | 2.4 s                 |

(The two runs used different prices, so this is a rough comparison.)

- Stampede: a key expires and all requests of that moment start the same slow
  query, because none of them finds anything in the cache.
- Single-flight: the first request does the work, the others wait for the same
  promise. Same idea as the token refresh in the web api-client.
- One promise per cache key, otherwise different filters would share a total.
- Remove the promise in `finally`: after an error the next request must be able
  to try again.
- It works per process: 3 copies of the service run at most 3 counts. A Redis
  lock (`SET NX`) would make it 1, but needs a lock expiry and waiting.
- It doesn't make the count faster, it only stops the repeated ones.

## Step 3.5: Redis is down

Product list in the web app, 1M products, no filters:

| Situation                      | Result                   |
| ------------------------------ | ------------------------ |
| Redis down, before the fix     | Error 500 after 5 s      |
| Redis down, after the fix      | Products in 0.3 to 0.7 s |
| Redis back, first request      | Products in 0.47 s       |
| Redis back, total in the cache | Products in under 0.02 s |

- Graceful degradation: when a part that only adds speed fails, the shop gets
  slower but keeps working. MongoDB has the real data.
- By default, node-redis keeps commands in a queue for 5 s while Redis is
  down, and the request waits with them. `disableOfflineQueue` makes them fail
  at once.
- A failed cache command counts as "not in the cache", so the service layer
  didn't change at all.
- The service also starts without Redis, and the client reconnects by itself.
- Log every failed command, otherwise nobody notices that the cache is gone.
- The price: if a product changes while Redis is down, its key can't be
  deleted. After Redis is back, the old product can show until the TTL ends
  (5 minutes at most).
- `/health` doesn't check Redis: the service can still do its job without it.
- This is only right for a cache. The cart will live in Redis itself, so there
  "continue without it" is not possible.

## Step 3.6: Rate limiting on login

15 wrong logins in a row, sent from the browser console:

| Limit             | Result                                         |
| ----------------- | ---------------------------------------------- |
| None              | 15 times 401, about 0.4 s each                 |
| 5 per 60 s per IP | 5 times 401, then 10 times 429 in 0.004 s each |

- Without a limit, a script can try passwords forever, and every try costs a
  slow bcrypt check. The limit runs first, so a blocked try costs almost
  nothing.
- The counter is in Redis: with 3 copies of the service, a counter in a
  variable would allow 3 times as many tries.
- Fixed window: `INCR` counts, `EXPIRE ... NX` starts the 60 s only once.
  Without `NX`, every new try would make the block longer.
- `trust proxy` = 1: the service only talks to the gateway, so without it all
  users would share the gateway's IP and one attacker would block everyone.
  Not `true`: then a client could invent an address in `X-Forwarded-For`.
- 429 plus `Retry-After` tells the client how long to wait. Web and mobile
  show it in the message.
- Redis down: logins work without a limit. Better than nobody can log in.
- Weak points: people on the same network share one IP, and an attacker with
  many IPs gets 5 tries on each. A second counter per email would help, but
  then an attacker can lock out a real user on purpose.
