import { createWriteStream, existsSync } from "node:fs";
import { mkdir, readFile, rename } from "node:fs/promises";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { z } from "zod";

// Real products from the "Amazon Reviews 2023" dataset (McAuley Lab, UCSD).
// For local learning only: the data and photos are not ours, so they are
// never committed (data/ is in .gitignore) and never published.
const BASE_URL =
  "https://huggingface.co/datasets/McAuley-Lab/Amazon-Reviews-2023/resolve/main/raw/meta_categories";

const FILES = [
  "Electronics",
  "Cell_Phones_and_Accessories",
  "Clothing_Shoes_and_Jewelry",
  "Home_and_Kitchen",
  "Beauty_and_Personal_Care",
];

const PER_FILE = 4_000;
// Without this limit almost half of the phone products would be cases.
const MAX_PER_CATEGORY = 300;

const DATA_DIR = new URL("./data/", import.meta.url);

// Only the fields we use. The dataset is external input, so we check it.
const RowSchema = z.object({
  title: z.string().trim().min(1),
  store: z.string().trim().min(1).max(100),
  price: z.number().positive(), // USD; more than half of the rows have none
  average_rating: z.number().min(1).max(5),
  rating_number: z.number().int().nonnegative(),
  description: z.array(z.string()),
  features: z.array(z.string()),
  categories: z.array(z.string()).min(2),
  images: z.array(z.object({ large: z.url() })).min(1),
  details: z.record(z.string(), z.unknown()),
  parent_asin: z.string(),
});

// What we keep, still without anything that belongs to our database.
const RealProductSchema = z.object({
  title: z.string(),
  brand: z.string(),
  description: z.string(),
  priceUsd: z.number(),
  rating: z.object({ avg: z.number(), count: z.number() }),
  categories: z.array(z.string()), // ["Electronics", "Camera & Photo", ...]
  images: z.array(z.string()),
  attributes: z.record(z.string(), z.string()),
});
export type RealProduct = z.infer<typeof RealProductSchema>;

// Details worth showing on the product page: dataset name → our name.
const ATTRIBUTES = {
  Color: "color",
  Material: "material",
  Style: "style",
  Size: "size",
};

function toRealProduct(row: z.infer<typeof RowSchema>): RealProduct {
  const attributes: Record<string, string> = {};
  for (const [from, to] of Object.entries(ATTRIBUTES)) {
    const value = row.details[from];
    if (typeof value === "string" && value) attributes[to] = value;
  }

  const text = row.description.length > 0 ? row.description : row.features;

  return {
    title: row.title.slice(0, 200).trim(),
    brand: row.store,
    description: text.join("\n").slice(0, 2_000).trim(),
    priceUsd: row.price,
    rating: { avg: row.average_rating, count: row.rating_number },
    categories: row.categories.slice(0, 3),
    images: row.images.slice(0, 5).map((image) => image.large),
    attributes,
  };
}

// A file is up to 18 GB, one product per line. We read it line by line and
// stop as soon as we have enough, so only a small part is downloaded.
async function download(file: string, target: URL): Promise<void> {
  const response = await fetch(`${BASE_URL}/meta_${file}.jsonl`);
  if (!response.ok || !response.body) {
    throw new Error(`Download of ${file} failed: HTTP ${response.status}`);
  }

  const body = Readable.fromWeb(response.body);
  const lines = createInterface({ input: body, crlfDelay: Infinity });

  // Write to a temporary name first: a broken download never looks finished.
  const temporary = new URL(`${target.href}.part`);
  const output = createWriteStream(temporary);
  const seen = new Set<string>();
  const perCategory = new Map<string, number>();
  let kept = 0;

  for await (const line of lines) {
    const row = RowSchema.safeParse(JSON.parse(line));
    if (!row.success || seen.has(row.data.parent_asin)) continue;

    const product = toRealProduct(row.data);
    const category = product.categories.join(" > ");
    const inCategory = perCategory.get(category) ?? 0;
    if (inCategory >= MAX_PER_CATEGORY) continue;

    seen.add(row.data.parent_asin);
    perCategory.set(category, inCategory + 1);
    output.write(`${JSON.stringify(product)}\n`);
    kept += 1;
    if (kept === PER_FILE) break;
  }

  body.destroy(); // stop the download
  await new Promise<void>((resolve, reject) => {
    output.on("error", reject);
    output.end(resolve);
  });
  await rename(temporary, target);
  console.log(`  ${file}: ${kept} products`);
}

async function loadFile(file: string): Promise<RealProduct[]> {
  const target = new URL(`${file}.jsonl`, DATA_DIR);
  if (!existsSync(target)) await download(file, target);

  const text = await readFile(target, "utf8");
  return text
    .trimEnd()
    .split("\n")
    .map((line) => RealProductSchema.parse(JSON.parse(line)));
}

// The first call downloads (needs internet), later calls read data/.
export async function loadRealProducts(): Promise<RealProduct[]> {
  await mkdir(DATA_DIR, { recursive: true });
  const files = await Promise.all(FILES.map(loadFile));

  // One from each file in turn, so every page shows a mix of categories.
  const longest = Math.max(...files.map((products) => products.length));
  return Array.from({ length: longest }, (_, i) =>
    files.flatMap((products) => products[i] ?? []),
  ).flat();
}
