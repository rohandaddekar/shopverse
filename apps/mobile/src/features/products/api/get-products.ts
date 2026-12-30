import {
  endpoints,
  type ProductCursorPage,
  type ProductListQuery,
  type ProductPage,
} from "@shopverse/shared-types";
import {
  infiniteQueryOptions,
  useInfiniteQuery,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

import type { ProductFilters } from "../store/product-filters-store";
import { productKeys } from "./product-keys";

const PAGE_SIZE = 20;

// The first response has a total, the ones loaded by cursor don't.
export type ProductListPage = ProductPage | ProductCursorPage;

// 1. Fetcher: same as web.
export function getProducts(
  params: Partial<ProductListQuery>,
  signal?: AbortSignal,
): Promise<ProductListPage> {
  return apiClient.get<ProductListPage>(endpoints.products.list, {
    params,
    signal,
  });
}

// What the screen wants: one flat array and the total.
// Defined at module level so its reference is stable → TanStack Query only
// re-runs it when the cached data actually changes.
function flattenPages(data: InfiniteData<ProductListPage>) {
  const firstMeta = data.pages[0]?.meta;

  return {
    products: data.pages.flatMap((page) => page.data),
    total: firstMeta && "total" in firstMeta ? firstMeta.total : 0,
  };
}

// 2. Infinite query options. One cache entry holds every part loaded so far:
//    { pages: [first, second, ...], pageParams: [undefined, "eyJj...", ...] }.
export function productsInfiniteQueryOptions(
  filters: ProductFilters,
  limit = PAGE_SIZE,
) {
  return infiniteQueryOptions({
    queryKey: productKeys.infinite(limit, filters),
    // pageParam = the cursor. undefined = the start of the list.
    queryFn: ({ pageParam, signal }) =>
      getProducts({ limit, cursor: pageParam, ...filters }, signal),
    initialPageParam: undefined as string | undefined,
    // undefined = no more products (hasNextPage becomes false).
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    select: flattenPages,
    // Refetching an infinite list requests EVERY loaded part again. With the
    // default 30 s that would happen on almost every return to the app.
    // Pull-to-refresh still works any time.
    staleTime: 5 * 60_000,
  });
}

// 3. Hook: what components call.
export function useInfiniteProducts(filters: ProductFilters) {
  return useInfiniteQuery(productsInfiniteQueryOptions(filters));
}

// Pull-to-refresh: drop every page except the first, so the refetch that
// follows is ONE request. (Refetching an infinite query re-requests EVERY
// loaded page, one after another.) Safe because the user is at the top of
// the list when pulling down, so the removed pages are off-screen.
export function keepOnlyFirstProductsPage(
  queryClient: QueryClient,
  filters: ProductFilters,
) {
  queryClient.setQueryData(
    productsInfiniteQueryOptions(filters).queryKey,
    (data) =>
      data
        ? {
            pages: data.pages.slice(0, 1),
            pageParams: data.pageParams.slice(0, 1),
          }
        : data,
  );
}
