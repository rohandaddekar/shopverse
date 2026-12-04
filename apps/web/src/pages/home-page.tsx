import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useProduct, useProducts } from "@/features/products";
import { formatPrice } from "@/lib/formatters";

// Temporary page: proves the products API layer works (Step 9c).
// Replaced by the real product list + detail pages in 9d.
export function HomePage() {
  const [page, setPage] = useState(1);
  const products = useProducts({ page, limit: 5 });

  // Detail query for the first product on the page (only once we know its id).
  const firstId = products.data?.data[0]?.id ?? "";
  const first = useProduct(firstId);

  if (products.isPending) return <p className="p-8">Loading...</p>;
  if (products.isError)
    return <p className="p-8">Error: {products.error.message}</p>;

  const { data, meta } = products.data;
  const totalPages = Math.ceil(meta.total / meta.limit);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 p-8">
      <h1 className="text-2xl font-bold">
        Page {meta.page} of {totalPages} ({meta.total} products)
        {products.isPlaceholderData && " · loading..."}
      </h1>

      <ul className="flex flex-col gap-1">
        {data.map((p) => (
          <li key={p.id}>
            {p.title} — {formatPrice(p.price)}{" "}
            <span className="text-muted-foreground line-through">
              {formatPrice(p.mrp)}
            </span>
          </li>
        ))}
      </ul>

      <div className="flex gap-2">
        <Button disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
          Previous
        </Button>
        <Button
          disabled={page >= totalPages}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </Button>
      </div>

      <p className="text-muted-foreground">
        Detail query for first item:{" "}
        {first.isSuccess
          ? `${first.data.title} (stock ${first.data.stock})`
          : "..."}
      </p>
    </main>
  );
}
