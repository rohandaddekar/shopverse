import { z } from "zod";

// Money is always an integer in paise (₹499.00 → 49900). Never floats.
const paise = z.number().int().nonnegative();

// 24-char hex string = MongoDB ObjectId. We reference other data by ID only.
const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Must be a valid id");

export const ProductStatusSchema = z.enum(["active", "draft", "archived"]);

// Base shape = fields a client is allowed to send. NO defaults here,
// because Update is built from this and defaults would overwrite real data.
const ProductFields = z.object({
  sku: z.string().trim().min(1).max(64),
  title: z.string().trim().min(1).max(200),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase-kebab-case"),
  description: z.string().max(5000),
  brand: z.string().trim().min(1).max(100),
  categoryId: objectId,
  price: paise,
  mrp: paise,
  stock: z.number().int().nonnegative(),
  images: z.array(z.url()).max(10),
  attributes: z.record(z.string(), z.unknown()),
  status: ProductStatusSchema,
});

// Create: defaults for optional fields + a cross-field rule.
export const CreateProductSchema = ProductFields.extend({
  description: ProductFields.shape.description.default(""),
  images: ProductFields.shape.images.default([]),
  attributes: ProductFields.shape.attributes.default({}),
  status: ProductFields.shape.status.default("draft"),
}).refine((p) => p.price <= p.mrp, {
  message: "Price cannot be greater than MRP",
  path: ["price"],
});

// Update: every field optional, NO defaults → only sent fields are changed.
// The price<=mrp rule needs the existing product, so the service layer checks it.
export const UpdateProductSchema = ProductFields.partial();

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
