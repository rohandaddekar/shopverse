// What GET /api/categories sends back: a flat list. parentId links each
// category to its parent (null = top level), so clients can build the tree.
export type Category = {
  id: string;
  name: string;
  parentId: string | null;
};
