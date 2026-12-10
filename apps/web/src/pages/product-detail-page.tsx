import { useParams } from "react-router";
import { ObjectIdSchema } from "@shopverse/shared-types";

import { NotFound } from "@/components/not-found";
import { ProductDetails } from "@/features/products";

// Thin page: read :id from the URL, hand it to the feature.
export function ProductDetailPage() {
  const { id } = useParams();

  // Same rule the backend uses. "/products/abc" can never exist, so show
  // the 404 right away instead of calling the API just to get a 400.
  const parsed = ObjectIdSchema.safeParse(id);
  if (!parsed.success) {
    return <NotFound title="Product not found" />;
  }

  return <ProductDetails id={parsed.data} />;
}
