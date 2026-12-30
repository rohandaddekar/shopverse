import {
  endpoints,
  type ItemResponse,
  type Product,
} from "@shopverse/shared-types";
import {
  type InfiniteData,
  queryOptions,
  useQuery,
} from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";
import { queryClient } from "@/lib/query-client";

import type { ProductListPage } from "./get-products";
import { productKeys } from "./product-keys";

// The API wraps single resources: { data: Product }. Unwrap here, so
// components get a plain Product (lists use Paginated<T> = { data, meta }).
export async function getProduct(
  id: string,
  signal?: AbortSignal,
): Promise<Product> {
  const body = await apiClient.get<ItemResponse<Product>>(
    endpoints.products.detail(id),
    { signal },
  );
  return body.data;
}

// Look for the product in every cached list page. The list endpoint returns
// FULL products, so the card the user just clicked already has everything
// the detail page needs. Also return WHEN that list was fetched, so
// TanStack knows how old (fresh or stale) the seeded data is.
function findInCachedLists(
  id: string,
): { product: Product; updatedAt: number | undefined } | undefined {
  const lists = queryClient.getQueriesData<InfiniteData<ProductListPage>>({
    queryKey: productKeys.lists(),
  });
  for (const [queryKey, list] of lists) {
    // One list = every part loaded so far while scrolling.
    const product = list?.pages
      .flatMap((page) => page.data)
      .find((p) => p.id === id);
    if (product) {
      return {
        product,
        updatedAt: queryClient.getQueryState(queryKey)?.dataUpdatedAt,
      };
    }
  }
  return undefined;
}

export function productQueryOptions(id: string) {
  return queryOptions({
    queryKey: productKeys.detail(id),
    queryFn: ({ signal }) => getProduct(id, signal),
    // No id yet (e.g. waiting for another query) → do not fetch.
    // Without this, "" would call GET /products/ = the LIST endpoint.
    enabled: id !== "",
    // Seed the detail cache from the list: clicking a card shows the
    // product instantly. Only runs when the detail cache is empty.
    initialData: () => findInCachedLists(id)?.product,
    // Seeded data is as old as the list it came from. If that list is
    // older than staleTime (30s), TanStack refetches in the background.
    initialDataUpdatedAt: () => findInCachedLists(id)?.updatedAt,
  });
}

export function useProduct(id: string) {
  return useQuery(productQueryOptions(id));
}
