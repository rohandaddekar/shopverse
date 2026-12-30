import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";

import { useInfiniteProducts } from "../api/get-products";
import type { ProductFilters } from "../utils/product-filters";
import { LoadMoreTrigger } from "./load-more-trigger";
import { ProductCard } from "./product-card";

const SKELETONS = 12;

const gridClass = "grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4";

// The products grid with all its states: loading, error, empty, data.
// More products load by themselves when the user scrolls near the end.
export function ProductList({ filters = {} }: { filters?: ProductFilters }) {
  const list = useInfiniteProducts(filters);

  if (list.isPending) {
    return (
      <div className={gridClass}>
        {Array.from({ length: SKELETONS }, (_, i) => (
          <Skeleton key={i} className="aspect-[3/4]" />
        ))}
      </div>
    );
  }

  // Only when there is nothing to show. If a LATER part fails, the products
  // already on the screen stay (see the end of the list below).
  if (list.isLoadingError) {
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-center">
        <p>Couldn't load products: {list.error.message}</p>
        <Button onClick={() => list.refetch()}>Try again</Button>
      </div>
    );
  }

  const { products, total } = list.data;

  // New filters are loading. Until then, products and total are the OLD ones.
  const isChangingFilters = list.isPlaceholderData;

  if (products.length === 0 && !isChangingFilters) {
    return (
      <p className="py-12 text-center">No products match these filters.</p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        {isChangingFilters ? (
          <>
            <Spinner /> Loading products...
          </>
        ) : (
          `${total.toLocaleString("en-IN")} products`
        )}
      </p>

      {/* New filters: the old list stays visible (dimmed) while loading. */}
      <div
        className={isChangingFilters ? `${gridClass} opacity-60` : gridClass}
      >
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      {/* Not there while something loads. It comes back after every load, so
          it also fires again when the screen still isn't full. Not there
          after an error either, or it would retry forever. */}
      {list.hasNextPage && !list.isFetching && !list.isFetchNextPageError && (
        <LoadMoreTrigger onVisible={() => void list.fetchNextPage()} />
      )}

      {list.isFetchingNextPage && (
        <p
          role="status"
          className="flex items-center justify-center gap-2 py-4 text-muted-foreground"
        >
          <Spinner /> Loading more products...
        </p>
      )}

      {list.isFetchNextPageError && !list.isFetchingNextPage && (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <p>Couldn't load more products: {list.error.message}</p>
          <Button onClick={() => list.fetchNextPage()}>Try again</Button>
        </div>
      )}

      {!list.hasNextPage && !isChangingFilters && (
        <p className="py-4 text-center text-sm text-muted-foreground">
          You've reached the end of the list.
        </p>
      )}
    </div>
  );
}
