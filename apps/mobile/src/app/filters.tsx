import { useRouter } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/text";
import { paths } from "@/config/paths";
import { FiltersForm } from "@/features/products";

// "/filters" → a bottom sheet on top of Home (see _layout.tsx). Thin route:
// it only knows where to go when the form is done.
export default function FiltersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  return (
    // Bottom padding keeps the last category above the navigation bar.
    <View
      className="flex-1 bg-background"
      style={{ paddingBottom: insets.bottom }}
    >
      <Text variant="h4" className="px-4 pt-5">
        Filters
      </Text>
      {/* dismissTo: back to the Home below us, not a second Home on top. */}
      <FiltersForm onDone={() => router.dismissTo(paths.home.getHref())} />
    </View>
  );
}
