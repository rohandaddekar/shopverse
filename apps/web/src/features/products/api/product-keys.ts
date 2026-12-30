import type { ProductFilters } from "../utils/product-filters";

// Query key factory: the ONE place that builds cache keys for products.
// Keys are hierarchical, so we can invalidate at any level later:
//   productKeys.all          → ["products"]                (everything)
//   productKeys.lists()      → ["products", "list"]        (every list)
//   productKeys.infinite(limit, filters)
//                            → ["products", "list", "infinite", { limit, ...filters }]
//   productKeys.detail(id)   → ["products", "detail", id]  (one product)
export const productKeys = {
  all: ["products"] as const,
  lists: () => [...productKeys.all, "list"] as const,
  // Filters are part of the key: other filters = another cache entry, which
  // starts at the top of the list by itself.
  infinite: (limit: number, filters: ProductFilters) =>
    [...productKeys.lists(), "infinite", { limit, ...filters }] as const,
  details: () => [...productKeys.all, "detail"] as const,
  detail: (id: string) => [...productKeys.details(), id] as const,
  categories: () => [...productKeys.all, "categories"] as const,
};
