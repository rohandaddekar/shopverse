import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Text } from "@/components/ui/text";
import { FiltersButton, ProductList } from "@/features/products";

// "/" → the Home tab: the product catalog. A thin route (like web's pages/):
// the list logic lives in features/products.
// No header here, so SafeAreaView adds padding for the status bar / notch
// ("top"). The bottom is already handled by the tab bar.
export default function HomeScreen() {
  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-background">
      <View className="flex-row items-center justify-between px-4 py-2">
        <Text variant="h3">ShopVerse</Text>
        <FiltersButton />
      </View>
      <ProductList />
    </SafeAreaView>
  );
}
