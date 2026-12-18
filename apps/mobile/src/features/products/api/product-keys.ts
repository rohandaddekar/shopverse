// Query key factory: the ONE place that builds cache keys for products
// (same hierarchy as web, so invalidating productKeys.lists() later hits
// both apps' list caches the same way):
//   productKeys.all             → ["products"]
//   productKeys.lists()         → ["products", "list"]
//   productKeys.infinite(limit) → ["products", "list", "infinite", { limit }]
//   productKeys.detail(id)      → ["products", "detail", id]   (M6)
// The infinite list gets its OWN key (not list({ page, limit })): its cache
// entry holds ALL loaded pages ({ pages, pageParams }), a different shape
// than one page. Two shapes under one key would break both.
export const productKeys = {
  all: ["products"] as const,
  lists: () => [...productKeys.all, "list"] as const,
  infinite: (limit: number) =>
    [...productKeys.lists(), "infinite", { limit }] as const,
  details: () => [...productKeys.all, "detail"] as const,
  detail: (id: string) => [...productKeys.details(), id] as const,
};
