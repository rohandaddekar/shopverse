import { NotFoundError, ValidationError } from "@shopverse/errors";
import type {
  CreateProductInput,
  Product,
  ProductCursorPage,
  ProductListQuery,
  ProductPage,
  UpdateProductInput,
} from "@shopverse/shared-types";

import {
  getCachedProduct,
  getCachedTotal,
  setCachedProduct,
  setCachedTotal,
  deleteCachedProduct,
} from "@/product.cache.js";
import {
  decodeProductCursor,
  encodeProductCursor,
  type ProductCursor,
} from "@/product.cursor.js";
import {
  countProducts,
  createProduct,
  deleteProduct,
  findProductById,
  findProducts,
  findProductsAfter,
  type ProductFilter,
  updateProduct,
} from "@/product.repository.js";

export async function createProductCommand(
  input: CreateProductInput,
): Promise<Product> {
  // Zod already checks this; kept on purpose so the service never trusts its callers.
  if (input.price > input.mrp) {
    throw new ValidationError("Price cannot be greater than MRP");
  }

  return createProduct(input);
}

function toNextCursor(next: ProductCursor | null): string | null {
  return next ? encodeProductCursor(next) : null;
}

// Cache-aside: look in the cache first. Not there? Ask the database and save
// the answer for the next request.
async function getProductTotal(filter: ProductFilter): Promise<number> {
  const cached = await getCachedTotal(filter);
  if (cached !== null) return cached;

  const total = await countProducts(filter);
  await setCachedTotal(filter, total);
  return total;
}

// Public catalog: customers only ever see active products.
export async function listProductsCommand(
  query: ProductListQuery,
): Promise<ProductPage | ProductCursorPage> {
  const { page, limit, cursor, ...filters } = query;
  // status comes last, so nothing in the query can ever override it.
  const filter = { ...filters, status: "active" as const };

  if (cursor !== undefined) {
    const { products, next } = await findProductsAfter(
      decodeProductCursor(cursor),
      limit,
      filter,
    );
    return { data: products, meta: { limit, nextCursor: toNextCursor(next) } };
  }

  const [{ products, next }, total] = await Promise.all([
    findProducts({ page, limit }, filter),
    getProductTotal(filter),
  ]);
  return {
    data: products,
    meta: { page, limit, total, nextCursor: toNextCursor(next) },
  };
}

export async function getProductCommand(id: string): Promise<Product> {
  const product = await findProductById(id);

  if (!product) {
    throw new NotFoundError("Product not found");
  }

  return product;
}

// Public product page: a draft/archived product behaves as if it doesn't
// exist (404, not 403), so we don't reveal unreleased products.
export async function getActiveProductCommand(id: string): Promise<Product> {
  const cached = await getCachedProduct(id);
  if (cached) return cached;

  const product = await getProductCommand(id);

  if (product.status !== "active") {
    throw new NotFoundError("Product not found");
  }

  // Only active products get this far, so the cache never holds a draft.
  await setCachedProduct(product);
  return product;
}

export async function updateProductCommand(
  id: string,
  input: UpdateProductInput,
): Promise<Product> {
  if (Object.keys(input).length === 0) {
    throw new ValidationError("At least one product field must be provided");
  }

  // Reuses getProductCommand → throws NotFoundError for us.
  const existing = await getProductCommand(id);

  const nextPrice = input.price ?? existing.price;
  const nextMrp = input.mrp ?? existing.mrp;

  if (nextPrice > nextMrp) {
    throw new ValidationError("Price cannot be greater than MRP");
  }

  const updated = await updateProduct(id, input);

  if (!updated) {
    throw new NotFoundError("Product not found");
  }

  // After the database, not before: otherwise a request in between would put
  // the old product back into the cache.
  await deleteCachedProduct(id);
  return updated;
}

export async function deleteProductCommand(id: string): Promise<void> {
  const deleted = await deleteProduct(id);

  if (!deleted) {
    throw new NotFoundError("Product not found");
  }

  await deleteCachedProduct(id);
}
