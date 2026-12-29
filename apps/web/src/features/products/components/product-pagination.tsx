import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";

import { productsQueryOptions } from "../api/get-products";
import { type ProductFilters, toProductSearch } from "../utils/product-filters";

type ProductPaginationProps = {
  page: number;
  limit: number;
  filters: ProductFilters;
  totalPages: number;
};

// Prev/Next are LINKS to ?page=N, not buttons with state: the URL is the
// source of truth, so pages are shareable and the Back button works.
export function ProductPagination({
  page,
  limit,
  filters,
  totalPages,
}: ProductPaginationProps) {
  const queryClient = useQueryClient();

  // Start loading the next page when the user hovers/focuses "Next",
  // so it's usually in the cache by the time they click.
  const prefetch = (target: number) => {
    void queryClient.prefetchQuery(
      productsQueryOptions({ page: target, limit, ...filters }),
    );
  };

  const hasPrev = page > 1;
  const hasNext = page < totalPages;

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-center gap-4"
    >
      {hasPrev ? (
        <Button asChild variant="outline">
          <Link to={`?${toProductSearch(filters, page - 1)}`}>Previous</Link>
        </Button>
      ) : (
        <Button variant="outline" disabled>
          Previous
        </Button>
      )}

      <span className="text-sm text-muted-foreground">
        Page {page} of {totalPages}
      </span>

      {hasNext ? (
        <Button asChild variant="outline">
          <Link
            to={`?${toProductSearch(filters, page + 1)}`}
            onMouseEnter={() => prefetch(page + 1)}
            onFocus={() => prefetch(page + 1)}
          >
            Next
          </Link>
        </Button>
      ) : (
        <Button variant="outline" disabled>
          Next
        </Button>
      )}
    </nav>
  );
}
