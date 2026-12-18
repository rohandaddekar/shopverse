import type { Product } from "@shopverse/shared-types";
import { Image } from "expo-image";
import { Link } from "expo-router";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/text";
import { paths } from "@/config/paths";
import { formatPrice } from "@/lib/formatters";

import { discountPercent } from "../utils/discount";

// expo-image is not a core React Native component, so NativeWind doesn't
// turn className into style for it → plain style object (module level, so
// it's not re-created on every render).
const imageStyle = { width: "100%", height: "100%" } as const;

export function ProductCard({ product }: { product: Product }) {
  const { id, title, brand, price, mrp, images, rating, stock } = product;
  const discount = discountPercent(price, mrp);
  const image = images[0];

  return (
    // Link asChild: Link gives its onPress (navigation) to the Pressable,
    // like <Link> wrapping an <a> on web. Pressable = a View that reacts to
    // touches (web: a clickable div); active: = while the finger is down.
    <Link href={paths.productDetail.getHref(id)} asChild>
      <Pressable className="flex-1 gap-1.5 rounded-lg border border-border bg-card p-2 active:opacity-70">
        <View className="aspect-square overflow-hidden rounded-md bg-muted">
          {image && (
            <Image
              source={image}
              alt={title}
              contentFit="cover" // = CSS object-fit: cover
              transition={150} // fade in instead of popping in
              style={imageStyle}
            />
          )}
        </View>

        <Text
          className="text-xs text-muted-foreground uppercase"
          numberOfLines={1}
        >
          {brand}
        </Text>
        {/* numberOfLines = web's line-clamp */}
        <Text className="text-sm font-medium" numberOfLines={2}>
          {title}
        </Text>

        <View className="flex-row flex-wrap items-baseline gap-x-1.5">
          <Text className="font-semibold">{formatPrice(price)}</Text>
          {discount > 0 && (
            <>
              <Text className="text-xs text-muted-foreground line-through">
                {formatPrice(mrp)}
              </Text>
              <Text className="text-xs font-medium text-green-600">
                {discount}% off
              </Text>
            </>
          )}
        </View>

        <View className="flex-row items-center justify-between">
          <Text className="text-xs text-muted-foreground">
            {rating.count > 0
              ? `★ ${rating.avg.toFixed(1)} (${rating.count})`
              : "No reviews yet"}
          </Text>
          {stock === 0 && (
            <Text className="text-xs font-medium text-destructive">
              Out of stock
            </Text>
          )}
        </View>
      </Pressable>
    </Link>
  );
}
