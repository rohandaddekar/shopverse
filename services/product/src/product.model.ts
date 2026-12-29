import mongoose, { Schema } from "mongoose";

// Sub-schema for rating. _id: false → Mongo won't add a useless _id to it.
const ratingSchema = new Schema(
  {
    avg: { type: Number, default: 0, min: 0, max: 5 },
    count: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    sku: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 64,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    description: {
      type: String,
      default: "",
      maxlength: 5000,
    },
    brand: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    mrp: {
      type: Number,
      required: true,
      min: 0,
    },
    stock: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    images: {
      type: [String],
      default: [],
    },
    attributes: {
      type: Schema.Types.Mixed,
      default: {},
    },
    // required + default → TypeScript knows rating is never null,
    // and Mongo fills it with { avg: 0, count: 0 } on create.
    rating: {
      type: ratingSchema,
      required: true,
      default: () => ({}),
    },
    status: {
      type: String,
      enum: ["active", "draft", "archived"],
      default: "draft",
    },
  },
  {
    timestamps: true,
    // Keep empty objects: by default Mongoose drops `attributes: {}` on save,
    // and the API would then send a product without `attributes`.
    minimize: false,
  },
);

// The public list: active products, newest first. status comes first, so all
// active products sit together in the index, already sorted by date. Counting
// them needs only the index, not the documents.
productSchema.index({ status: 1, createdAt: -1, _id: -1 });

// The list with a category, and optionally a price range. Order = ESR:
// Equality (status, categoryId), Sort (createdAt, _id), Range (price).
// price is last: it can't narrow the search much there, but Mongo can check
// it in the index without opening the document.
productSchema.index({
  status: 1,
  categoryId: 1,
  createdAt: -1,
  _id: -1,
  price: 1,
});

export const ProductModel = mongoose.model("Product", productSchema);
