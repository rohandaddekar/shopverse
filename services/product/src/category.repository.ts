import type { Category } from "@shopverse/shared-types";

import { CategoryModel } from "@/category.model.js";

// Sorted by path, so children come right after their parent.
export async function findCategories(): Promise<Category[]> {
  const rows = await CategoryModel.find()
    .sort({ path: 1 })
    .select({ name: 1, parentId: 1 })
    .lean()
    .exec();

  return rows.map((row) => ({
    id: row._id.toString(),
    name: row.name,
    parentId: row.parentId?.toString() ?? null,
  }));
}
