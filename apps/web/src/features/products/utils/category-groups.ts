import type { Category } from "@shopverse/shared-types";

export type CategoryGroup = {
  id: string;
  name: string;
  options: { id: string; label: string }[];
};

// Flat list → one group per top-level category. The label holds the names
// below it ("Women › Shoes"), because "Shoes" alone exists four times.
export function groupCategories(categories: Category[]): CategoryGroup[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const groups = new Map<string, CategoryGroup>();

  for (const category of categories) {
    const names: string[] = [];
    let top = category;

    // Walk up to the top level, collecting the names on the way.
    while (top.parentId !== null) {
      names.unshift(top.name);
      const parent = byId.get(top.parentId);
      if (!parent) break;
      top = parent;
    }

    const group = groups.get(top.id) ?? {
      id: top.id,
      name: top.name,
      options: [],
    };
    groups.set(top.id, group);

    // Products are never directly in a top-level category.
    if (names.length > 0) {
      group.options.push({ id: category.id, label: names.join(" › ") });
    }
  }

  return [...groups.values()].filter((group) => group.options.length > 0);
}
