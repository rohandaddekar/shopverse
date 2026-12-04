import { queryOptions, useQuery } from "@tanstack/react-query";
import type { Product } from "@shopverse/shared-types";

import { apiClient } from "@/lib/api-client";

import { productKeys } from "./product-keys";

// The API wraps single resources: { data: Product }. Unwrap here, so
// components get a plain Product (lists use Paginated<T> = { data, meta }).
export async function getProduct(
  id: string,
  signal?: AbortSignal,
): Promise<Product> {
  const body = await apiClient.get<{ data: Product }>(`/products/${id}`, {
    signal,
  });
  return body.data;
}

export function productQueryOptions(id: string) {
  return queryOptions({
    queryKey: productKeys.detail(id),
    queryFn: ({ signal }) => getProduct(id, signal),
    // No id yet (e.g. waiting for another query) → do not fetch.
    // Without this, "" would call GET /products/ = the LIST endpoint.
    enabled: id !== "",
  });
}

export function useProduct(id: string) {
  return useQuery(productQueryOptions(id));
}
