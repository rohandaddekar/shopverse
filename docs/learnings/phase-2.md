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
