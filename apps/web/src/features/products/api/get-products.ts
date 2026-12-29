import {
  endpoints,
  type ProductListQuery,
  type Paginated,
  type Product,
} from "@shopverse/shared-types";
import {
  keepPreviousData,
  queryOptions,
  useQuery,
} from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

import { productKeys } from "./product-keys";

// 1. Fetcher: plain async function, knows the URL and the response type.
export function getProducts(
  params: ProductListQuery,
  signal?: AbortSignal,
): Promise<Paginated<Product>> {
  return apiClient.get<Paginated<Product>>(endpoints.products.list, {
    params,
    signal,
  });
}

// 2. Query options: key + fetcher bundled together, so a hook, a prefetch
//    (e.g. "next page" on hover) or a router loader all use the SAME key.
export function productsQueryOptions(params: ProductListQuery) {
  return queryOptions({
    queryKey: productKeys.list(params),
    queryFn: ({ signal }) => getProducts(params, signal),
    // While page 3 loads, keep showing page 2 instead of a loading flash.
    placeholderData: keepPreviousData,
  });
}

// 3. Hook: what components actually call.
export function useProducts(params: ProductListQuery) {
  return useQuery(productsQueryOptions(params));
}
