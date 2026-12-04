import type { Product } from "@shopverse/shared-types";
import { Link } from "react-router";

import { formatPrice } from "@/lib/formatters";

// Integer maths on paise: (299900 - 249900) / 299900 → 17 (%).
function discountPercent(price: number, mrp: number): number {
  return mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
}

export function ProductCard({ product }: { product: Product }) {
  const { id, title, brand, price, mrp, images, rating, stock } = product;
  const discount = discountPercent(price, mrp);
  const image = images[0];

  return (
    <Link
      to={`/products/${id}`}
      className="group flex flex-col gap-2 rounded-lg border p-3 transition-shadow hover:shadow-md"
    >
      <div className="aspect-square overflow-hidden rounded-md bg-muted">
        {image && (
          <img
            src={image}
            alt={title}
            loading="lazy" // only download when scrolled near
            width={600}
            height={600}
            className="size-full object-cover transition-transform group-hover:scale-105"
          />
        )}
      </div>

      <p className="text-xs text-muted-foreground uppercase">{brand}</p>
      <h2 className="line-clamp-2 text-sm font-medium">{title}</h2>

      <div className="flex items-baseline gap-2">
        <span className="font-semibold">{formatPrice(price)}</span>
        {discount > 0 && (
          <>
            <span className="text-xs text-muted-foreground line-through">
              {formatPrice(mrp)}
            </span>
            <span className="text-xs font-medium text-green-600">
              {discount}% off
            </span>
          </>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        {rating.count > 0 ? (
          <span>
            ★ {rating.avg.toFixed(1)} ({rating.count})
          </span>
        ) : (
          <span>No reviews yet</span>
        )}
        {stock === 0 && (
          <span className="font-medium text-destructive">Out of stock</span>
        )}
      </div>
    </Link>
  );
}
