import {
  endpoints,
  type Paginated,
  type Product,
  type ProductListQuery,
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

// 1. Fetcher: same as web (the backend doesn't know about infinite scroll,
//    it still serves ?page=&limit=).
export function getProducts(
  params: ProductListQuery,
  signal?: AbortSignal,
): Promise<Paginated<Product>> {
  return apiClient.get<Paginated<Product>>(endpoints.products.list, {
    params,
    signal,
  });
}

// What the screen wants: one flat array, not a list of pages.
// Defined at module level so its reference is stable → TanStack Query only
// re-runs it when the cached data actually changes.
function flattenPages(data: InfiniteData<Paginated<Product>, number>) {
  return {
    products: data.pages.flatMap((page) => page.data),
    total: data.pages.at(-1)?.meta.total ?? 0,
  };
}

// 2. Infinite query options. Instead of ONE page per key (web), the cache
//    entry holds every page loaded so far: { pages: [p1, p2, ...], pageParams: [1, 2, ...] }.
export function productsInfiniteQueryOptions(
  filters: ProductFilters,
  limit = PAGE_SIZE,
) {
  return infiniteQueryOptions({
    queryKey: productKeys.infinite(limit, filters),
    // pageParam = the page number to load (1, then whatever getNextPageParam returns).
    queryFn: ({ pageParam, signal }) =>
      getProducts({ page: pageParam, limit, ...filters }, signal),
    initialPageParam: 1,
    // Called with the last loaded page: return the next page number,
    // or undefined = "no more pages" (hasNextPage becomes false).
    getNextPageParam: (lastPage) => {
      const { page, limit, total } = lastPage.meta;
      return page * limit < total ? page + 1 : undefined;
    },
    select: flattenPages,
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
