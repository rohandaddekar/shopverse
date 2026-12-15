import { faker } from "@faker-js/faker";
import mongoose, { Types } from "mongoose";
import { z } from "zod";

import { CategoryModel } from "../../services/product/src/category.model.js";
// Reuse product-service's models so the schema lives in ONE place.
// (Relative imports: the @/ alias only exists inside the service.)
import { ProductModel } from "../../services/product/src/product.model.js";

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
  .default(10_000)
  .parse(args.find((arg) => !arg.startsWith("--")));

const BATCH_SIZE = 1_000;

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

// ── Category tree ─────────────────────────────────────────────────────
type CategoryNode = { name: string; children?: CategoryNode[] };

const CATEGORY_TREE: CategoryNode[] = [
  {
    name: "Electronics",
    children: [
      { name: "Mobiles" },
      { name: "Laptops" },
      { name: "Headphones" },
    ],
  },
  {
    name: "Footwear",
    children: [
      {
        name: "Shoes",
        children: [
          { name: "Running" },
          { name: "Sneakers" },
          { name: "Formal" },
        ],
      },
      { name: "Sandals" },
    ],
  },
  {
    name: "Home & Kitchen",
    children: [{ name: "Cookware" }, { name: "Furniture" }],
  },
  {
    name: "Books",
    children: [{ name: "Fiction" }, { name: "Non-fiction" }],
  },
];

// Products are attached to leaf categories only.
type Leaf = { id: Types.ObjectId; rootSlug: string };

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// Parents are inserted before children: a child needs the parent's _id
// (parentId) and the parent's path to build its own path.
async function insertCategoryTree(
  nodes: CategoryNode[],
  parent: { id: Types.ObjectId; path: string } | null,
  leaves: Leaf[],
): Promise<void> {
  for (const node of nodes) {
    const segment = slugify(node.name);
    const path = parent ? `${parent.path}/${segment}` : segment;

    const doc = await CategoryModel.create({
      name: node.name,
      slug: path.replaceAll("/", "-"), // full path → globally unique
      parentId: parent?.id ?? null,
      path,
    });

    if (node.children?.length) {
      await insertCategoryTree(node.children, { id: doc._id, path }, leaves);
    } else {
      leaves.push({ id: doc._id, rootSlug: path.split("/")[0] ?? segment });
    }
  }
}

// ── Product generation ────────────────────────────────────────────────
// A fixed pool of brands, so brands repeat (useful later for filters/facets).
const BRANDS = faker.helpers.uniqueArray(() => faker.company.name(), 80);

// Flexible attributes, different per top-level category.
function attributesFor(rootSlug: string): Record<string, unknown> {
  switch (rootSlug) {
    case "electronics":
      return {
        color: faker.color.human(),
        warrantyMonths: faker.helpers.arrayElement([6, 12, 24]),
      };
    case "footwear":
      return {
        color: faker.color.human(),
        material: faker.commerce.productMaterial(),
        sizes: faker.helpers
          .arrayElements([6, 7, 8, 9, 10, 11], { min: 2, max: 6 })
          .sort((a, b) => a - b),
      };
    case "books":
      return {
        author: faker.person.fullName(),
        pages: faker.number.int({ min: 80, max: 900 }),
        language: faker.helpers.arrayElement(["English", "Hindi"]),
      };
    default:
      return {
        color: faker.color.human(),
        material: faker.commerce.productMaterial(),
      };
  }
}

function makeProduct(index: number, leaves: Leaf[]) {
  const n = index + 1;
  const leaf = faker.helpers.arrayElement(leaves);
  const brand = faker.helpers.arrayElement(BRANDS);
  const title = `${brand} ${faker.commerce.productName()}`.slice(0, 200);
  const sku = `SV-${String(n).padStart(7, "0")}`;

  // Money in paise, whole rupees. Business rule: price <= mrp.
  const mrpRupees = faker.number.int({ min: 199, max: 49_999 });
  const discountPct = faker.helpers.arrayElement([
    0, 0, 5, 10, 15, 20, 25, 30, 40, 50, 60,
  ]);
  const mrp = mrpRupees * 100;
  const price = Math.round((mrpRupees * (100 - discountPct)) / 100) * 100;

  const ratingCount = faker.number.int({ min: 0, max: 2_000 });

  return {
    sku,
    title,
    // Faker WILL repeat titles at 10k → the number suffix keeps slugs unique.
    slug: `${slugify(title)}-${n}`,
    description: faker.commerce.productDescription(),
    brand,
    categoryId: leaf.id,
    price,
    mrp,
    stock: faker.number.int({ min: 0, max: 500 }),
    images: [`https://picsum.photos/seed/${sku}/600/600`],
    attributes: attributesFor(leaf.rootSlug),
    rating: {
      avg:
        ratingCount === 0
          ? 0
          : faker.number.float({ min: 1, max: 5, fractionDigits: 1 }),
      count: ratingCount,
    },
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

  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  console.log(`Connected to ${mongoose.connection.name}`);

  // Make sure unique indexes (sku, slug) exist before inserting.
  await Promise.all([ProductModel.init(), CategoryModel.init()]);

  // deleteMany (not drop) → keeps the indexes. Safe to re-run.
  await ProductModel.deleteMany({});
  await CategoryModel.deleteMany({});
  console.log("Cleared products and categories");

  const leaves: Leaf[] = [];
  await insertCategoryTree(CATEGORY_TREE, null, leaves);
  console.log(`Inserted categories (${leaves.length} leaves)`);

  console.log(
    `Inserting ${PRODUCT_COUNT} products in batches of ${BATCH_SIZE}...`,
  );
  const start = performance.now();

  for (let offset = 0; offset < PRODUCT_COUNT; offset += BATCH_SIZE) {
    const size = Math.min(BATCH_SIZE, PRODUCT_COUNT - offset);
    const batch = Array.from({ length: size }, (_, i) =>
      makeProduct(offset + i, leaves),
    );

    // ordered (default): stop at the first error → a broken seed fails loudly.
    await ProductModel.insertMany(batch);

    process.stdout.write(`\r  ${offset + size}/${PRODUCT_COUNT}`);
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
