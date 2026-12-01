import type {
  CreateProductInput,
  Paginated,
  PaginationQuery,
  Product,
  UpdateProductInput,
} from "@shopverse/shared-types";
import {
  createProduct,
  deleteProduct,
  findProductById,
  findProducts,
  updateProduct,
} from "@/product.repository.js";
import { NotFoundError, ValidationError } from "@shopverse/errors";

export async function createProductCommand(
  input: CreateProductInput,
): Promise<Product> {
  // Zod already checks this; kept on purpose so the service never trusts its callers.
  if (input.price > input.mrp) {
    throw new ValidationError("Price cannot be greater than MRP");
  }

  return createProduct(input);
}

export async function listProductsCommand(
  query: PaginationQuery,
): Promise<Paginated<Product>> {
  return findProducts(query);
}

export async function getProductCommand(id: string): Promise<Product> {
  const product = await findProductById(id);

  if (!product) {
    throw new NotFoundError("Product not found");
  }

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

  return updated;
}

export async function deleteProductCommand(id: string): Promise<void> {
  const deleted = await deleteProduct(id);

  if (!deleted) {
    throw new NotFoundError("Product not found");
  }
}
