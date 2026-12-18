import { Link } from "expo-router";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { paths } from "@/config/paths";

// "/" → the Home tab. Temporary content; the product list comes in M5.
// No header here, so SafeAreaView adds padding for the status bar / notch
// ("top"). The bottom is already handled by the tab bar.
export default function HomeScreen() {
  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-background">
      <View className="gap-4 p-4">
        <Text variant="h3">ShopVerse</Text>
        <Text variant="muted">Products come in M5.</Text>
        {/* asChild: Link gives its onPress to our Button (like asChild on web). */}
        <Link href={paths.productDetail.getHref("demo-123")} asChild>
          <Button>
            <Text>Open a product</Text>
          </Button>
        </Link>
        <Button variant="outline">
          <Text>Outline button</Text>
        </Button>
      </View>
    </SafeAreaView>
  );
}
