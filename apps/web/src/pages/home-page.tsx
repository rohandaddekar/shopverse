import { useQuery } from "@tanstack/react-query";
import type { Paginated, Product } from "@shopverse/shared-types";

import { Button } from "@/components/ui/button";
import { ApiError, apiClient } from "@/lib/api-client";

// Temporary page: proves the api-client + dev proxy work (Step 9b).
// Replaced by the product list in 9d.
export function HomePage() {
  const products = useQuery({
    queryKey: ["temp-products"],
    queryFn: ({ signal }) =>
      apiClient.get<Paginated<Product>>("/products", {
        params: { page: 1, limit: 3 },
        signal,
      }),
  });

  const me = useQuery({
    queryKey: ["temp-me"],
    queryFn: ({ signal }) => apiClient.get<unknown>("/users/me", { signal }),
    retry: false,
  });

  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-4xl font-bold tracking-tight">Hello ShopVerse</h1>

      <p>
        {products.isPending && "Loading products..."}
        {products.isError && `Products error: ${products.error.message}`}
        {products.isSuccess &&
          `${products.data.meta.total} products. First: ${products.data.data[0]?.title}`}
      </p>

      <p className="text-muted-foreground">
        {me.isError && me.error instanceof ApiError
          ? `/me → ${me.error.status} ${me.error.code}: ${me.error.message}`
          : me.isSuccess
            ? "/me → logged in"
            : "/me → ..."}
      </p>

      <Button onClick={() => products.refetch()}>Refetch</Button>
    </main>
  );
}
