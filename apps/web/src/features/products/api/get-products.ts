import {
  endpoints,
  type ProductCursorPage,
  type ProductListQuery,
  type ProductPage,
} from "@shopverse/shared-types";
import {
  type InfiniteData,
  infiniteQueryOptions,
  keepPreviousData,
  useInfiniteQuery,
} from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

import type { ProductFilters } from "../utils/product-filters";
import { productKeys } from "./product-keys";

const PAGE_SIZE = 24; // divisible by 2, 3 and 4 → full rows at every breakpoint

// The first response has a total, the ones loaded by cursor don't.
export type ProductListPage = ProductPage | ProductCursorPage;

// 1. Fetcher: plain async function, knows the URL and the response type.
export function getProducts(
  params: Partial<ProductListQuery>,
  signal?: AbortSignal,
): Promise<ProductListPage> {
  return apiClient.get<ProductListPage>(endpoints.products.list, {
    params,
    signal,
  });
}

// What the list component wants: one flat array and the total. Defined at
// module level, so TanStack only re-runs it when the cached data changes.
function flattenPages(data: InfiniteData<ProductListPage>) {
  const firstMeta = data.pages[0]?.meta;

  return {
    products: data.pages.flatMap((page) => page.data),
    total: firstMeta && "total" in firstMeta ? firstMeta.total : 0,
  };
}

// 2. Query options. One cache entry holds every part loaded so far:
//    { pages: [first, second, ...], pageParams: [undefined, "eyJj...", ...] }
export function productsInfiniteQueryOptions(filters: ProductFilters) {
  return infiniteQueryOptions({
    queryKey: productKeys.infinite(PAGE_SIZE, filters),
    // pageParam = the cursor. undefined = the start of the list.
    queryFn: ({ pageParam, signal }) =>
      getProducts({ limit: PAGE_SIZE, cursor: pageParam, ...filters }, signal),
    initialPageParam: undefined as string | undefined,
    // undefined = no more products (hasNextPage becomes false).
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    select: flattenPages,
    // After a filter change, keep showing the old list until the new one is
    // here, instead of a loading flash.
    placeholderData: keepPreviousData,
    // Refetching an infinite list requests EVERY loaded part again. With the
    // default 30 s that would happen on almost every return to the tab.
    staleTime: 5 * 60_000,
  });
}

// 3. Hook: what components actually call.
export function useInfiniteProducts(filters: ProductFilters) {
  return useInfiniteQuery(productsInfiniteQueryOptions(filters));
}
