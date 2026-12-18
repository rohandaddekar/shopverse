import { ObjectIdSchema } from "@shopverse/shared-types";
import { useLocalSearchParams } from "expo-router";

import { NotFound } from "@/components/not-found";
import { ProductDetails } from "@/features/products";

// "/products/abc" → [id] in the file name is a dynamic segment
// (web: "/products/:id"). Thin route: read the param, hand it to the feature.
export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  // Same rule the backend uses. A deep link like /products/abc can never
  // exist, so show the 404 right away instead of calling the API for a 400.
  const parsed = ObjectIdSchema.safeParse(id);
  if (!parsed.success) {
    return <NotFound title="Product not found" />;
  }

  return <ProductDetails id={parsed.data} />;
}
