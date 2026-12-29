import type { Category } from "@shopverse/shared-types";

import { findCategories } from "@/category.repository.js";

export async function listCategoriesCommand(): Promise<Category[]> {
  return findCategories();
}
