import { PaginationQuerySchema } from "@shopverse/shared-types";
import { useSearchParams } from "react-router";

import {
  parseProductFilters,
  ProductFilterBar,
  ProductList,
} from "@/features/products";

// Same rule the backend uses for ?page= (integer ≥ 1), but anything invalid
// ("abc", "-3", missing) falls back to page 1 instead of showing an error.
const PageParamSchema = PaginationQuerySchema.shape.page.catch(1);

// Thin page: read the URL, hand the result to the feature.
export function ProductsPage() {
  const [searchParams] = useSearchParams();
  const page = PageParamSchema.parse(searchParams.get("page") ?? undefined);
  const filters = parseProductFilters(searchParams);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">All products</h1>
      <ProductFilterBar filters={filters} />
      <ProductList page={page} filters={filters} />
    </div>
  );
}
