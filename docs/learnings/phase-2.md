# Phase 2: Indexing

## Step 2.2: Why is the product list slow?

Query: page 1 of the public list (active products, newest first, limit 24), 1M products.

| Query             | Docs returned | Docs read | Time                              |
| ----------------- | ------------- | --------- | --------------------------------- |
| List page 1       | 24            | 1,000,000 | 7,318 ms first run, 2,555 ms next |
| One product by id | 1             | 1         | not measured                      |

- `explain("executionStats")` shows how MongoDB ran a query.
- Plan for the list: `COLLSCAN` (read every document), then `SORT`.
- `limit(24)` reduces what is returned, not what is read.
- `_id` is fast because MongoDB creates an index on it automatically.
- Warning sign: docs read is much bigger than docs returned.

## Step 2.3: First index

Index: `{ createdAt: -1, _id: -1 }`, the same order as the list's sort.

| `find` for page 1 | Before    | After |
| ----------------- | --------- | ----- |
| Docs read         | 1,000,000 | 27    |
| Time              | 2,555 ms  | 5 ms  |

- New plan: `IXSCAN` (read the index), `FETCH` (get the document), `LIMIT`.
- Cost: 9 MB on disk, and every new product must also be added to the index.
- The whole request still takes about 700 ms: `countDocuments` reads all
  1,000,000 documents to get the total.
- Measure the whole request, not only the query you fixed.

## Step 2.4a: Compound index for the list and the count

Index: `{ status: 1, createdAt: -1, _id: -1 }`. It replaces the 2.3 index.

| Count of active products | Before    | After   |
| ------------------------ | --------- | ------- |
| Docs read                | 1,000,000 | 0       |
| Index entries read       | 0         | 899,981 |

Whole list request: 707-1,212 ms before, 301-446 ms after.

- Field order matters: `status` first keeps all active products together,
  already sorted by date. One index serves both queries.
- The count needs only the index, but it still reads every active entry.
- Mongoose creates indexes from the schema but never drops removed ones.
  Drop the old index by hand after the new code is running.

## Step 2.4b and 2.4c: Filters and their index

New filters: category, min price, max price. They live in the URL.

Index: `{ status: 1, categoryId: 1, createdAt: -1, _id: -1, price: 1 }`.
The 2.4a index stays for the list without a category.

| Women > Shoes, ₹1000-3000    | Before          | After  |
| ---------------------------- | --------------- | ------ |
| Docs read for the list       | 2,606           | 24     |
| Docs read for the count      | 899,981         | 0      |
| Whole request in the browser | 1.0 s to 6.30 s | 335 ms |

- ESR rule for the field order: Equality, Sort, Range.
- With price before the date, the entries are sorted by price, so MongoDB
  can't read them newest first.
- price is in the index, so MongoDB can check it without opening documents.
- An index helps most when the query gives its first fields. Max price without
  a category still takes 2.30 s: the count reads 899,982 index entries.
- Cost: 25 MB on disk, and one more index to update on every write.
- Times change between runs (disk or memory). The number of docs read doesn't.

## Step 2.5a: Cursor pagination (backend)

A cursor is a bookmark: "the 24 products after this one".

| 1M products, same 24 products | Index entries read | Whole request |
| ----------------------------- | ------------------ | ------------- |
| `?page=37001`                 | about 888,000      | 1.38 s        |
| `?cursor=...`                 | about 25           | 0.014 s       |

- `skip` walks past every entry before the page. A cursor jumps to its place
  in the index, so every position in the list is equally fast.
- A cursor request doesn't count the total. The count was most of the time
  on page 1.
- The cursor needs `createdAt` and `_id`: many products share a `createdAt`.
- To know if there is more, read `limit + 1` rows instead of counting.
- A new product doesn't make the next page repeat an old one.
- No new index: the cursor uses the same order as the list's sort.
- The price: no jump to page 500, and no total.
- `?page=N` still works, because installed mobile apps use it.

## Step 2.5b: Infinite list on web

| Request (1M products)    | Time             |
| ------------------------ | ---------------- |
| First (counts the total) | 0.38 to 0.83 s   |
| Next products, by cursor | 0.009 to 0.046 s |

- `useInfiniteQuery` keeps every loaded part in one cache entry. The cursor
  is its `pageParam`.
- `IntersectionObserver` is built into the browser and says when the end of
  the list comes near the screen. No library and no scroll listener needed.
- It only reports a change. The trigger is removed while loading and added
  again after, so a tall screen also gets filled.
- After an error it must not retry by itself, or it would loop forever.
- Refetching an infinite list requests every loaded part, so `staleTime` is
  5 minutes here.
- The filter bar is sticky: with a long list nobody scrolls back up.
- A cursor is encoded, not encrypted: anyone can read it.

## Step 2.5c: Cursor pagination on mobile

| Request from the phone (1M products) | Time             |
| ------------------------------------ | ---------------- |
| First (counts the total)             | 0.36 to 0.60 s   |
| Next products, by cursor             | 0.007 to 0.012 s |

- The screen didn't change. Only `pageParam` did: a cursor, not a number.
- `FlatList`'s `onEndReached` does what `IntersectionObserver` does on web.
- The total comes from the first response, the others don't have one.
- `?page=N` stays in the API: apps already installed on phones still use it.
- Native has no `<select>` and no `position: sticky`. The select box is our
  own component, and a `flex-1` middle part keeps the buttons at the bottom.

## Phase 2 summary

1M products, everything on one laptop:

| What                                 | Before    | After   |
| ------------------------------------ | --------- | ------- |
| First 24 products, documents read    | 1,000,000 | 24      |
| First 24 products, query time        | 2,555 ms  | 5 ms    |
| Shoes with a price range, docs read  | 2,606     | 24      |
| Products after page 37,000           | 1.38 s    | 0.014 s |
| Load test, 10 users, average request | 9.58 s    | ... s   |
| Load test, 10 users, requests/s      | 0.95      | ...     |

What we chose, and when to pick something else:

| We use         | Alternative                  | When to pick the alternative                       |
| -------------- | ---------------------------- | -------------------------------------------------- |
| Compound index | One index per field          | Fields are searched alone, not together            |
| Cursor         | Page numbers (`skip`)        | Small lists, or people must jump to page N         |
| Exact total    | `estimatedDocumentCount`     | An estimate of the whole collection is good enough |
| MongoDB index  | A search engine (OpenSearch) | Searching words inside text (Phase 4)              |

Still slow: every first request counts about 900,000 index entries.

The one thing to remember: compare "documents read" with "documents returned".
