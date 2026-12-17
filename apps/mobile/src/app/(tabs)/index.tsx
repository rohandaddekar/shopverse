import { Link } from "expo-router";
import { Text, View } from "react-native";

import { paths } from "@/config/paths";

// "/" → the Home tab. Temporary content; the product list comes in M5.
export default function HomeScreen() {
  return (
    <View className="flex-1 items-center justify-center gap-4">
      <Text className="text-2xl font-semibold text-foreground">Home</Text>
      {/* asChild: Link gives its navigation to the child (like Radix/shadcn
          asChild on web), and our Text keeps its className. */}
      <Link href={paths.productDetail.getHref("demo-123")} asChild>
        <Text className="text-base text-primary underline">Open a product</Text>
      </Link>
    </View>
  );
}
