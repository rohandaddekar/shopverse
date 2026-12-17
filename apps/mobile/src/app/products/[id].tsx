import { useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

// "/products/abc" → [id] in the file name is a dynamic segment
// (web: "/products/:id"). Placeholder; the real detail screen comes in M6.
export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <View className="flex-1 items-center justify-center gap-2">
      <Text className="text-2xl font-semibold text-foreground">Product</Text>
      <Text className="text-base text-muted-foreground">id: {id}</Text>
    </View>
  );
}
