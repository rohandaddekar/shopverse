import type { ProductListQuery } from "@shopverse/shared-types";

// Query key factory: the ONE place that builds cache keys for products.
// Keys are hierarchical, so we can invalidate at any level later:
//   productKeys.all          → ["products"]                        (everything)
//   productKeys.lists()      → ["products", "list"]                (every page)
//   productKeys.list(params) → ["products", "list", {page, limit}] (one page)
//   productKeys.detail(id)   → ["products", "detail", id]          (one product)
export const productKeys = {
  all: ["products"] as const,
  lists: () => [...productKeys.all, "list"] as const,
  list: (params: ProductListQuery) => [...productKeys.lists(), params] as const,
  details: () => [...productKeys.all, "detail"] as const,
  detail: (id: string) => [...productKeys.details(), id] as const,
  categories: () => [...productKeys.all, "categories"] as const,
};
