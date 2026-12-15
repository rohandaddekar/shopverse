import { Link } from "react-router";

import { NotFound } from "@/components/not-found";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { paths } from "@/config/paths";
import { ApiError } from "@/lib/api-client";
import { formatPrice } from "@/lib/formatters";

import { useProduct } from "../api/get-product";
import { discountPercent } from "../utils/discount";
import { ProductGallery } from "./product-gallery";

// attributes is a flexible per-category object: { color: "blue",
// warrantyMonths: 6, sizes: ["S", "M"] }. Turn each value into text.
function formatAttribute(value: unknown): string {
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

// "warrantyMonths" → "Warranty months"
function formatAttributeName(key: string): string {
  const words = key.replace(/([A-Z])/g, " $1").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// One product with all its states: loading, not found, error, data.
export function ProductDetails({ id }: { id: string }) {
  const product = useProduct(id);

  if (product.isPending) {
    return (
      <div className="grid gap-8 md:grid-cols-2">
        <Skeleton className="aspect-square" />
        <div className="flex flex-col gap-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (product.isError) {
    // 404 = the product doesn't exist, or isn't active (draft/archived).
    // The API says "not found" for both, on purpose.
    if (product.error instanceof ApiError && product.error.status === 404) {
      return (
        <NotFound
          title="Product not found"
          message="This product doesn't exist or is no longer available."
        />
      );
    }
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-center">
        <p>Couldn't load this product: {product.error.message}</p>
        <Button onClick={() => product.refetch()}>Try again</Button>
      </div>
    );
  }

  const {
    title,
    brand,
    description,
    price,
    mrp,
    stock,
    images,
    rating,
    sku,
    attributes,
  } = product.data;
  const discount = discountPercent(price, mrp);
  const attributeEntries = Object.entries(attributes);

  return (
    <div className="flex flex-col gap-6">
      {/* React 19 moves <title> into <head> for us. */}
      <title>{`${title} | ShopVerse`}</title>

      <Link
        to={paths.home.getHref()}
        className="text-sm text-muted-foreground hover:underline"
      >
        ← All products
      </Link>

      <div className="grid gap-8 md:grid-cols-2">
        {/* key: a different product = a fresh gallery (selected image resets). */}
        <ProductGallery key={id} images={images} title={title} />

        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground uppercase">{brand}</p>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>

          {rating.count > 0 ? (
            <p className="text-sm">
              ★ {rating.avg.toFixed(1)}{" "}
              <span className="text-muted-foreground">
                ({rating.count} ratings)
              </span>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">No reviews yet</p>
          )}

          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-semibold">{formatPrice(price)}</span>
            {discount > 0 && (
              <>
                <span className="text-muted-foreground line-through">
                  {formatPrice(mrp)}
                </span>
                <span className="font-medium text-green-600">
                  {discount}% off
                </span>
              </>
            )}
          </div>

          {stock === 0 ? (
            <p className="font-medium text-destructive">Out of stock</p>
          ) : stock <= 10 ? (
            <p className="font-medium text-orange-600">Only {stock} left</p>
          ) : (
            <p className="font-medium text-green-600">In stock</p>
          )}

          {description && <p className="leading-relaxed">{description}</p>}

          {attributeEntries.length > 0 && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t pt-4 text-sm">
              {attributeEntries.map(([key, value]) => (
                <div key={key} className="contents">
                  <dt className="text-muted-foreground">
                    {formatAttributeName(key)}
                  </dt>
                  <dd>{formatAttribute(value)}</dd>
                </div>
              ))}
            </dl>
          )}

          <p className="text-xs text-muted-foreground">SKU: {sku}</p>
        </div>
      </div>
    </div>
  );
}
