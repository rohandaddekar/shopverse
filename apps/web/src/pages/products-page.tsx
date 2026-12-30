import { useSearchParams } from "react-router";

import {
  parseProductFilters,
  ProductFilterBar,
  ProductList,
} from "@/features/products";

// Thin page: read the URL, hand the result to the feature.
export function ProductsPage() {
  const [searchParams] = useSearchParams();
  const filters = parseProductFilters(searchParams);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">All products</h1>
      <ProductFilterBar filters={filters} />
      <ProductList filters={filters} />
    </div>
  );
}
