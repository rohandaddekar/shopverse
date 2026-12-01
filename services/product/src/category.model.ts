import mongoose, { Schema } from "mongoose";

// A category tree stored with two helpers:
// - parentId: direct parent (null for top-level)
// - path: "footwear/shoes/running" → find a whole subtree with one prefix query
const categorySchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    parentId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    path: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true,
  },
);

export const CategoryModel = mongoose.model("Category", categorySchema);
