import { z } from "zod";

// Money is always an integer in paise (₹499.00 → 49900). Never floats.
const paise = z.number().int().nonnegative();

// 24-char hex string = MongoDB ObjectId. We reference other data by ID only.
const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Must be a valid id");

export const ProductStatusSchema = z.enum(["active", "draft", "archived"]);

// Base shape = fields a client is allowed to send.
// No _id, rating, createdAt, updatedAt — the server controls those.
const ProductInputBase = z.object({
  sku: z.string().trim().min(1).max(64),
  title: z.string().trim().min(1).max(200),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase-kebab-case"),
  description: z.string().max(5000).default(""),
  brand: z.string().trim().min(1).max(100),
  categoryId: objectId,
  price: paise,
  mrp: paise,
  stock: z.number().int().nonnegative(),
  images: z.array(z.url()).max(10).default([]),
  attributes: z.record(z.string(), z.unknown()).default({}),
  status: ProductStatusSchema.default("draft"),
});

// Create: all required fields + a cross-field rule.
export const CreateProductSchema = ProductInputBase.refine(
  (p) => p.price <= p.mrp,
  { message: "Price cannot be greater than MRP", path: ["price"] },
);

// Update: every field optional (PATCH semantics).
// The price<=mrp rule needs the existing product, so the service layer checks it.
export const UpdateProductSchema = ProductInputBase.partial();

export type ProductStatus = z.infer<typeof ProductStatusSchema>;
export type CreateProductInput = z.infer<typeof CreateProductSchema>;
export type UpdateProductInput = z.infer<typeof UpdateProductSchema>;

// What the API sends back (dates are strings in JSON).
export type Product = CreateProductInput & {
  id: string;
  rating: { avg: number; count: number };
  createdAt: string;
  updatedAt: string;
};
