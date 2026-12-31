import type { Product } from "@shopverse/shared-types";

import { redis } from "@/infra/redis.js";
import type { ProductFilter } from "@/product.repository.js";

// How old a total may be. Longer = fewer counts, but a new product shows up
// in the total later.
const TOTAL_TTL_SECONDS = 60;

// Longer than the total: every update deletes the key, so the TTL is only the
// safety net (and removes products that nobody looks at).
const PRODUCT_TTL_SECONDS = 5 * 60;

// Every filter has its own total, so every filter needs its own key.
// Example: products:total:active:all:100000-300000
export function totalKey({
  status,
  categoryId,
  minPrice,
  maxPrice,
}: ProductFilter): string {
  return [
    "products:total",
    status ?? "any",
    categoryId ?? "all",
    `${minPrice ?? ""}-${maxPrice ?? ""}`,
  ].join(":");
}

// null = not in the cache (never saved, or expired).
export async function getCachedTotal(
  filter: ProductFilter,
): Promise<number | null> {
  const value = await redis.get(totalKey(filter));

  // Redis stores text. Compare with null: a total of 0 is a valid value.
  return value === null ? null : Number(value);
}

export async function setCachedTotal(
  filter: ProductFilter,
  total: number,
): Promise<void> {
  await redis.set(totalKey(filter), String(total), {
    expiration: { type: "EX", value: TOTAL_TTL_SECONDS },
  });
}

const productKey = (id: string) => `products:detail:${id}`;

export async function getCachedProduct(id: string): Promise<Product | null> {
  const value = await redis.get(productKey(id));

  return value === null ? null : (JSON.parse(value) as Product);
}

export async function setCachedProduct(product: Product): Promise<void> {
  await redis.set(productKey(product.id), JSON.stringify(product), {
    expiration: { type: "EX", value: PRODUCT_TTL_SECONDS },
  });
}

// Invalidation: call this after every change of the product.
export async function deleteCachedProduct(id: string): Promise<void> {
  await redis.del(productKey(id));
}
