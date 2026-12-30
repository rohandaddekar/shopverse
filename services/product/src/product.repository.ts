import { ConflictError } from "@shopverse/errors";
import type {
  CreateProductInput,
  PaginationQuery,
  Product,
  ProductStatus,
  UpdateProductInput,
} from "@shopverse/shared-types";
import mongoose from "mongoose";

import type { ProductCursor } from "@/product.cursor.js";
import { ProductModel } from "@/product.model.js";

// 11000 = MongoDB "duplicate key" error (a unique index was violated).
function isDuplicateKeyError(error: unknown): boolean {
  return (
    error instanceof mongoose.mongo.MongoServerError && error.code === 11000
  );
}

// What a product looks like in Mongo (plain object, from .lean() or .toObject()).
type ProductRow = mongoose.InferSchemaType<typeof ProductModel.schema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

// DB shape → API shape. The ONLY place that knows about _id, ObjectId and Date.
function toProduct(row: ProductRow): Product {
  return {
    id: row._id.toString(),
    sku: row.sku,
    title: row.title,
    slug: row.slug,
    description: row.description,
    brand: row.brand,
    categoryId: row.categoryId.toString(),
    price: row.price,
    mrp: row.mrp,
    stock: row.stock,
    images: row.images,
    // Old documents may not have the field (Mongoose used to drop empty {}).
    attributes: (row.attributes ?? {}) as Record<string, unknown>,
    rating: { avg: row.rating.avg, count: row.rating.count },
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function createProduct(
  input: CreateProductInput,
): Promise<Product> {
  try {
    const doc = await ProductModel.create(input);
    return toProduct(doc.toObject());
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new ConflictError("SKU or slug already exists");
    }
    throw error;
  }
}

// Optional filters for listing, in our own words (no Mongo operators), so the
// service layer doesn't need to know Mongo. Prices are in paise, inclusive.
export type ProductFilter = {
  status?: ProductStatus;
  categoryId?: string;
  minPrice?: number;
  maxPrice?: number;
};

// Our filter → Mongo filter. A field we don't set is not filtered on.
function toMongoFilter({
  status,
  categoryId,
  minPrice,
  maxPrice,
}: ProductFilter): mongoose.QueryFilter<ProductRow> {
  const filter: mongoose.QueryFilter<ProductRow> = {};

  if (status !== undefined) filter.status = status;
  if (categoryId !== undefined) {
    filter.categoryId = new mongoose.Types.ObjectId(categoryId);
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {
      ...(minPrice !== undefined && { $gte: minPrice }),
      ...(maxPrice !== undefined && { $lte: maxPrice }),
    };
  }

  return filter;
}

// Newest first. _id breaks ties: batch-inserted products share the same
// createdAt ms.
const NEWEST_FIRST = { createdAt: -1, _id: -1 } as const;

// Some products, plus where to continue (null = these were the last ones).
export type ProductSlice = {
  products: Product[];
  next: ProductCursor | null;
};

// Both queries below read limit + 1 rows. The extra row is never returned, it
// only tells us that there is more, without counting.
function toSlice(rows: ProductRow[], limit: number): ProductSlice {
  const products = rows.slice(0, limit).map(toProduct);
  const last = products.at(-1);
  const hasMore = rows.length > limit;

  return {
    products,
    next: hasMore && last ? { createdAt: last.createdAt, id: last.id } : null,
  };
}

// By page number: Mongo walks past every skipped entry, so page 37,000 is
// much slower than page 1.
export async function findProducts(
  { page, limit }: PaginationQuery,
  filter: ProductFilter = {},
): Promise<ProductSlice> {
  const rows = await ProductModel.find(toMongoFilter(filter))
    .sort(NEWEST_FIRST)
    .skip((page - 1) * limit)
    .limit(limit + 1)
    .lean() // plain JS objects, not full Mongoose documents
    .exec();

  return toSlice(rows, limit);
}

// Slow with many products: Mongo reads one index entry per match.
export async function countProducts(
  filter: ProductFilter = {},
): Promise<number> {
  return ProductModel.countDocuments(toMongoFilter(filter)).exec();
}

// By bookmark: Mongo jumps to that place in the index and reads on from
// there. Equally fast everywhere in the list: no skip, no count.
export async function findProductsAfter(
  cursor: ProductCursor,
  limit: number,
  filter: ProductFilter = {},
): Promise<ProductSlice> {
  const createdAt = new Date(cursor.createdAt);

  const rows = await ProductModel.find({
    ...toMongoFilter(filter),
    // "After" in this sort order = older, or the same time with a smaller _id.
    $or: [
      { createdAt: { $lt: createdAt } },
      { createdAt, _id: { $lt: new mongoose.Types.ObjectId(cursor.id) } },
    ],
  })
    .sort(NEWEST_FIRST)
    .limit(limit + 1)
    .lean()
    .exec();

  return toSlice(rows, limit);
}

export async function findProductById(id: string): Promise<Product | null> {
  const row = await ProductModel.findById(id).lean().exec();
  return row ? toProduct(row) : null;
}

export async function updateProduct(
  id: string,
  input: UpdateProductInput,
): Promise<Product | null> {
  try {
    const row = await ProductModel.findByIdAndUpdate(
      id,
      { $set: input },
      { returnDocument: "after", runValidators: true },
    )
      .lean()
      .exec();
    return row ? toProduct(row) : null;
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new ConflictError("SKU or slug already exists");
    }
    throw error;
  }
}

// Returns true if a product was deleted.
export async function deleteProduct(id: string): Promise<boolean> {
  const result = await ProductModel.deleteOne({ _id: id }).exec();
  return result.deletedCount === 1;
}
