import {
  type ProductListQuery,
  ProductListQuerySchema,
} from "@shopverse/shared-types";

// The filters live in the URL (?categoryId=...&minPrice=50000), not in
// useState: a filtered list can be shared, reloaded, and Back works.
export type ProductFilters = Omit<ProductListQuery, "page" | "limit">;

const { categoryId, minPrice, maxPrice } = ProductListQuerySchema.shape;

// Same rules as the backend. An invalid value is ignored, not an error page.
export function parseProductFilters(params: URLSearchParams): ProductFilters {
  const read = (name: string) => params.get(name) || undefined;

  return {
    categoryId: categoryId.catch(undefined).parse(read("categoryId")),
    minPrice: minPrice.catch(undefined).parse(read("minPrice")),
    maxPrice: maxPrice.catch(undefined).parse(read("maxPrice")),
  };
}

// The other direction: filters (+ page) → URL. Empty filters are left out.
export function toProductSearch(filters: ProductFilters, page?: number) {
  const params = new URLSearchParams();

  for (const [name, value] of Object.entries({ page, ...filters })) {
    if (value !== undefined) params.set(name, String(value));
  }
  return params.toString();
}
