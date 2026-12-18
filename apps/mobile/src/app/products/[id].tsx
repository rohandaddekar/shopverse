import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { Text } from "@/components/ui/text";

// "/products/abc" → [id] in the file name is a dynamic segment
// (web: "/products/:id"). Placeholder; the real detail screen comes in M6.
export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <View className="flex-1 items-center justify-center gap-2">
      <Text variant="h3">Product</Text>
      <Text variant="muted">id: {id}</Text>
    </View>
  );
}
