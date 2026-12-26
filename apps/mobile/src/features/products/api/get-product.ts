import {
  endpoints,
  type ItemResponse,
  type Paginated,
  type Product,
} from "@shopverse/shared-types";
import {
  queryOptions,
  useQuery,
  type InfiniteData,
} from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";
import { queryClient } from "@/lib/query-client";

import { productKeys } from "./product-keys";

// The API wraps single resources: { data: Product }. Unwrap here, so
// components get a plain Product (same as web).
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

// Look for the product in the cached infinite list. Same idea as web, but
// a different cache SHAPE: web has one entry per page ({ data, meta }),
// mobile has one entry holding every page ({ pages: [{ data, meta }, ...] }).
// getQueriesData returns the RAW cache, not the `select`ed flat array.
function findInCachedLists(
  id: string,
): { product: Product; updatedAt: number | undefined } | undefined {
  const lists = queryClient.getQueriesData<
    InfiniteData<Paginated<Product>, number>
  >({ queryKey: productKeys.lists() });

  for (const [queryKey, list] of lists) {
    for (const page of list?.pages ?? []) {
      const product = page.data.find((p) => p.id === id);
      if (product) {
        return {
          product,
          updatedAt: queryClient.getQueryState(queryKey)?.dataUpdatedAt,
        };
      }
    }
  }
  return undefined;
}

export function productQueryOptions(id: string) {
  return queryOptions({
    queryKey: productKeys.detail(id),
    queryFn: ({ signal }) => getProduct(id, signal),
    // Seed the detail cache from the list: tapping a card shows the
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
