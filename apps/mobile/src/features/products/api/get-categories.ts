import {
  type Category,
  endpoints,
  type ItemResponse,
} from "@shopverse/shared-types";
import { queryOptions, useQuery } from "@tanstack/react-query";

import { apiClient } from "@/lib/api-client";

import { productKeys } from "./product-keys";

async function getCategories(signal?: AbortSignal): Promise<Category[]> {
  const body = await apiClient.get<ItemResponse<Category[]>>(
    endpoints.categories.list,
    { signal },
  );
  return body.data;
}

export function categoriesQueryOptions() {
  return queryOptions({
    queryKey: productKeys.categories(),
    queryFn: ({ signal }) => getCategories(signal),
    // Categories almost never change: load them once per app start.
    staleTime: Infinity,
  });
}

export function useCategories() {
  return useQuery(categoriesQueryOptions());
}
