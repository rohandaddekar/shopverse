import { colors } from "@shopverse/design-tokens";
import { Stack } from "expo-router";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ErrorState } from "@/components/error-state";
import { NotFound } from "@/components/not-found";
import { Text } from "@/components/ui/text";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { ApiError } from "@/lib/api-client";
import { formatPrice } from "@/lib/formatters";

import { useProduct } from "../api/get-product";
import { discountPercent } from "../utils/discount";
import { ProductGallery } from "./product-gallery";

// attributes is a flexible per-category object: { color: "blue",
// warrantyMonths: 6, sizes: ["S", "M"] }. Turn each value into text.
function formatAttribute(value: unknown): string {
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

// "warrantyMonths" → "Warranty months"
function formatAttributeName(key: string): string {
  const words = key.replace(/([A-Z])/g, " $1").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// One product with all its states: loading, not found, error, data.
export function ProductDetails({ id }: { id: string }) {
  const scheme = useColorScheme();
  const product = useProduct(id);

  // Only when there was nothing to seed from (e.g. opened via a deep link).
  // From a list card, initialData skips this state completely.
  if (product.isPending) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color={colors[scheme].primary} />
      </View>
    );
  }

  // 404 = doesn't exist, or not active (draft/archived); the API says
  // "not found" for both, on purpose. Checked even when we have seeded data:
  // the background refetch can find out the product is gone.
  if (product.error instanceof ApiError && product.error.status === 404) {
    return (
      <NotFound
        title="Product not found"
        message="This product doesn't exist or is no longer available."
      />
    );
  }

  // Nothing to show at all (same rule as the list: a failed background
  // refetch keeps showing the data we already have).
  if (product.isLoadingError) {
    return (
      <View className="flex-1 justify-center">
        <ErrorState
          message={`Couldn't load this product: ${product.error.message}`}
          onRetry={() => void product.refetch()}
        />
      </View>
    );
  }

  const {
    title,
    brand,
    description,
    price,
    mrp,
    stock,
    images,
    rating,
    sku,
    attributes,
  } = product.data;
  const discount = discountPercent(price, mrp);
  const attributeEntries = Object.entries(attributes);

  return (
    // Bottom edge only: the Stack header already handles the top, and on
    // edge-to-edge Android the content would otherwise end under the
    // system navigation bar.
    <SafeAreaView edges={["bottom"]} className="flex-1 bg-background">
      {/* Rendering <Stack.Screen> inside a screen sets that screen's header
          options (web: React 19 <title>). Long titles get an ellipsis. */}
      <Stack.Screen options={{ title }} />

      <ScrollView>
        {/* key: a different product = a fresh gallery (index resets). */}
        <ProductGallery key={id} images={images} title={title} />

        <View className="gap-3 p-4">
          <Text className="text-sm text-muted-foreground uppercase">
            {brand}
          </Text>
          <Text variant="h3">{title}</Text>

          {rating.count > 0 ? (
            <Text className="text-sm">
              ★ {rating.avg.toFixed(1)}{" "}
              <Text className="text-sm text-muted-foreground">
                ({rating.count} ratings)
              </Text>
            </Text>
          ) : (
            <Text variant="muted">No reviews yet</Text>
          )}

          <View className="flex-row flex-wrap items-baseline gap-x-3">
            <Text className="text-3xl font-semibold">{formatPrice(price)}</Text>
            {discount > 0 && (
              <>
                <Text className="text-muted-foreground line-through">
                  {formatPrice(mrp)}
                </Text>
                <Text className="font-medium text-green-600">
                  {discount}% off
                </Text>
              </>
            )}
          </View>

          {stock === 0 ? (
            <Text className="font-medium text-destructive">Out of stock</Text>
          ) : stock <= 10 ? (
            <Text className="font-medium text-orange-600">
              Only {stock} left
            </Text>
          ) : (
            <Text className="font-medium text-green-600">In stock</Text>
          )}

          {description ? (
            <Text className="leading-relaxed">{description}</Text>
          ) : null}

          {attributeEntries.length > 0 && (
            <View className="gap-2 border-t border-border pt-4">
              {attributeEntries.map(([key, value]) => (
                <View key={key} className="flex-row gap-4">
                  <Text className="w-32 text-sm text-muted-foreground">
                    {formatAttributeName(key)}
                  </Text>
                  <Text className="flex-1 text-sm">
                    {formatAttribute(value)}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <Text className="text-xs text-muted-foreground">SKU: {sku}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
