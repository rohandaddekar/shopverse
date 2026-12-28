import { faker } from "@faker-js/faker";
import mongoose, { Types } from "mongoose";
import { z } from "zod";

import { CategoryModel } from "../../services/product/src/category.model.js";
// Reuse product-service's models so the schema lives in ONE place.
// (Relative imports: the @/ alias only exists inside the service.)
import { ProductModel } from "../../services/product/src/product.model.js";
import { loadRealProducts, type RealProduct } from "./dataset.js";

// ── Config ────────────────────────────────────────────────────────────
const EnvSchema = z.object({
  MONGO_URI: z
    .string()
    .startsWith("mongodb", "MONGO_URI must be a MongoDB URI"),
});

const envResult = EnvSchema.safeParse(process.env);
if (!envResult.success) {
  console.error("❌ Invalid env:\n" + z.prettifyError(envResult.error));
  process.exit(1);
}
const env = envResult.data;

// CLI: `pnpm seed:products [count] [--force]`
const args = process.argv.slice(2);
const FORCE = args.includes("--force");

const PRODUCT_COUNT = z.coerce
  .number()
  .int()
  .positive()
  .default(20_000)
  .parse(args.find((arg) => !arg.startsWith("--")));

const BATCH_SIZE = 1_000;

// The dataset has prices in US dollars. A fixed rate keeps every run equal.
const RUPEES_PER_DOLLAR = 85;

// This script DELETES data. Only allow local databases unless --force is given.
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function assertSafeTarget(uri: string): void {
  let host: string;
  try {
    host = new URL(uri).hostname;
  } catch {
    host = "(unparseable URI)"; // e.g. multi-host replica-set URIs
  }

  if (LOCAL_HOSTS.has(host) || FORCE) return;

  throw new Error(
    `Refusing to wipe non-local database "${host}". ` +
      `Re-run with --force if you really mean it.`,
  );
}

// Same seed → same data every run → fair before/after measurements.
faker.seed(42);

// ── Categories ────────────────────────────────────────────────────────
function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function categoryPath(names: string[]): string {
  return names.map(slugify).join("/");
}

// ["Electronics", "Camera & Photo", "Lenses"] needs three categories:
// electronics → electronics/camera-photo → electronics/camera-photo/lenses.
// Returns the id of every category, by path.
async function insertCategories(
  products: RealProduct[],
): Promise<Map<string, Types.ObjectId>> {
  const ids = new Map<string, Types.ObjectId>();
  const categories = [];

  for (const { categories: names } of products) {
    for (const [i, name] of names.entries()) {
      const path = categoryPath(names.slice(0, i + 1));
      if (ids.has(path)) continue;

      const id = new Types.ObjectId();
      ids.set(path, id);
      categories.push({
        _id: id,
        name,
        slug: path.replaceAll("/", "-"), // full path → globally unique
        // The parent comes first in `names`, so its id already exists.
        parentId: ids.get(categoryPath(names.slice(0, i))) ?? null,
        path,
      });
    }
  }

  await CategoryModel.insertMany(categories);
  return ids;
}

// ── Products ──────────────────────────────────────────────────────────
// Real: title, brand, description, photos, rating, price.
// Made up (the dataset has none): stock, discount (mrp) and status.
function makeProduct(
  real: RealProduct,
  isCopy: boolean,
  index: number,
  categoryIds: Map<string, Types.ObjectId>,
) {
  const n = index + 1;

  // A copy costs up to 20% more or less, like the same item from another shop.
  const priceFactor = isCopy ? faker.number.float({ min: 0.8, max: 1.2 }) : 1;

  // Money in paise, whole rupees. Business rule: price <= mrp.
  const priceRupees = Math.max(
    1,
    Math.round(real.priceUsd * RUPEES_PER_DOLLAR * priceFactor),
  );
  const discountPct = faker.helpers.arrayElement([
    0, 0, 5, 10, 15, 20, 25, 30, 40, 50, 60,
  ]);
  const mrpRupees = Math.round((priceRupees * 100) / (100 - discountPct));

  return {
    sku: `SV-${String(n).padStart(7, "0")}`,
    title: real.title,
    // Two products can have the same title → the number keeps slugs unique.
    slug: `${slugify(real.title.slice(0, 80))}-${n}`,
    description: real.description,
    brand: real.brand,
    categoryId: categoryIds.get(categoryPath(real.categories)),
    price: priceRupees * 100,
    mrp: mrpRupees * 100,
    stock: faker.number.int({ min: 0, max: 500 }),
    images: real.images,
    attributes: real.attributes,
    rating: real.rating,
    status: faker.helpers.weightedArrayElement([
      { weight: 90, value: "active" as const },
      { weight: 7, value: "draft" as const },
      { weight: 3, value: "archived" as const },
    ]),
  };
}

// ── Main ──────────────────────────────────────────────────────────────
async function main() {
  assertSafeTarget(env.MONGO_URI);

  // Before touching the database: if the download fails, nothing is deleted.
  console.log("Loading real products (the first run downloads them)...");
  const realProducts = (await loadRealProducts()).slice(0, PRODUCT_COUNT);

  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  console.log(`Connected to ${mongoose.connection.name}`);

  // Make sure unique indexes (sku, slug) exist before inserting.
  await Promise.all([ProductModel.init(), CategoryModel.init()]);

  // deleteMany (not drop) → keeps the indexes. Safe to re-run.
  await ProductModel.deleteMany({});
  await CategoryModel.deleteMany({});
  console.log("Cleared products and categories");

  const categoryIds = await insertCategories(realProducts);
  console.log(`Inserted ${categoryIds.size} categories`);

  console.log(
    `Inserting ${PRODUCT_COUNT} products in batches of ${BATCH_SIZE}...`,
  );
  const start = performance.now();

  for (let offset = 0; offset < PRODUCT_COUNT; offset += BATCH_SIZE) {
    const size = Math.min(BATCH_SIZE, PRODUCT_COUNT - offset);
    const batch = Array.from({ length: size }, (_, i) => {
      const index = offset + i;
      // We need more products than we have, so we go through the real ones
      // again and again. Counting from the end makes the last round the
      // originals: they are the newest, so the shop shows them first.
      const fromEnd = PRODUCT_COUNT - 1 - index;
      const real = realProducts[fromEnd % realProducts.length];
      const isCopy = fromEnd >= realProducts.length;
      return makeProduct(real, isCopy, index, categoryIds);
    });

    // ordered (default): stop at the first error → a broken seed fails loudly.
    await ProductModel.insertMany(batch);

    process.stdout.write(`\r  ${offset + batch.length}/${PRODUCT_COUNT}`);
  }

  const seconds = (performance.now() - start) / 1000;
  const total = await ProductModel.countDocuments();
  console.log(
    `\n✅ ${total} products in ${seconds.toFixed(1)}s (${Math.round(total / seconds)} docs/s)`,
  );
}

main()
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
