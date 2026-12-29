import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { paths } from "@/config/paths";

import { useProducts } from "../api/get-products";
import { type ProductFilters, toProductSearch } from "../utils/product-filters";
import { ProductCard } from "./product-card";
import { ProductPagination } from "./product-pagination";

const PAGE_SIZE = 24; // divisible by 2, 3 and 4 → full rows at every breakpoint

const gridClass = "grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4";

// The products grid with all its states: loading, error, empty, data.
export function ProductList({
  page,
  filters = {},
}: {
  page: number;
  filters?: ProductFilters;
}) {
  const products = useProducts({ page, limit: PAGE_SIZE, ...filters });

  if (products.isPending) {
    return (
      <div className={gridClass}>
        {Array.from({ length: PAGE_SIZE }, (_, i) => (
          <Skeleton key={i} className="aspect-[3/4]" />
        ))}
      </div>
    );
  }

  if (products.isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-center">
        <p>Couldn't load products: {products.error.message}</p>
        <Button onClick={() => products.refetch()}>Try again</Button>
      </div>
    );
  }

  const { data, meta } = products.data;
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.limit));

  if (meta.total === 0) {
    return (
      <p className="py-12 text-center">No products match these filters.</p>
    );
  }

  // e.g. someone edits the URL to ?page=99999
  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-center">
        <p>No products on this page.</p>
        <Button asChild variant="outline">
          <Link
            to={{
              pathname: paths.home.getHref(),
              search: toProductSearch(filters),
            }}
          >
            Back to page 1
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-muted-foreground">
        {meta.total.toLocaleString("en-IN")} products
      </p>

      {/* Old page stays visible (dimmed) while the next one loads. */}
      <div
        className={
          products.isPlaceholderData ? `${gridClass} opacity-60` : gridClass
        }
      >
        {data.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      <ProductPagination
        page={meta.page}
        limit={meta.limit}
        filters={filters}
        totalPages={totalPages}
      />
    </div>
  );
}
