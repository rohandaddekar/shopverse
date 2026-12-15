import type { CreateProductInput } from "@shopverse/shared-types";
import { Types } from "mongoose";

import { ProductModel } from "@/product.model.js";

let counter = 0;

// A valid create-product body. Each call gets a unique sku/slug,
// override only what the test cares about.
export function productInput(
  overrides: Partial<CreateProductInput> = {},
): CreateProductInput {
  counter += 1;

  return {
    sku: `SKU-${counter}`,
    title: `Test product ${counter}`,
    slug: `test-product-${counter}`,
    description: "",
    brand: "Acme",
    categoryId: new Types.ObjectId().toString(),
    price: 49900,
    mrp: 59900,
    stock: 10,
    images: [],
    attributes: {},
    status: "active",
    ...overrides,
  };
}

// Arrange step: put a product straight into the DB (skips the API on purpose,
// so a test about GET doesn't depend on POST working).
export async function insertProduct(
  overrides: Partial<CreateProductInput> = {},
): Promise<string> {
  const doc = await ProductModel.create(productInput(overrides));
  return doc._id.toString();
}
