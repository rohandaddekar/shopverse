import type { Category } from "@shopverse/shared-types";

// The shape SectionList wants: a title plus the rows (`data`) below it.
export type CategorySection = {
  id: string;
  title: string;
  data: { id: string; label: string }[];
};

// Flat list → one section per top-level category. The label holds the names
// below it ("Women › Shoes"), because "Shoes" alone exists four times.
// Same logic as web's groupCategories.
export function toCategorySections(categories: Category[]): CategorySection[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const sections = new Map<string, CategorySection>();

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

    const section = sections.get(top.id) ?? {
      id: top.id,
      title: top.name,
      data: [],
    };
    sections.set(top.id, section);

    // Products are never directly in a top-level category.
    if (names.length > 0) {
      section.data.push({ id: category.id, label: names.join(" › ") });
    }
  }

  return [...sections.values()].filter((section) => section.data.length > 0);
}
