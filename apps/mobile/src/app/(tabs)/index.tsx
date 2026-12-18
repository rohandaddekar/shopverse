import type { Paginated, Product } from "@shopverse/shared-types";
import { useQuery } from "@tanstack/react-query";
import { Link } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { paths } from "@/config/paths";
import { ApiError, apiClient } from "@/lib/api-client";

// TEMPORARY (M4): proves the phone reaches the gateway through the
// api-client. Replaced by features/products + the product list in M5.
function ApiCheck() {
  const query = useQuery({
    queryKey: ["m4-api-check"],
    queryFn: ({ signal }) =>
      apiClient.get<Paginated<Product>>("/products", {
        params: { limit: 1 },
        signal,
      }),
  });

  if (query.isPending) {
    return <ActivityIndicator />;
  }

  if (query.isError) {
    const { error } = query;
    return (
      <View className="gap-2">
        <Text className="text-destructive">
          {error instanceof ApiError
            ? `${error.code} (${error.status}): ${error.message}`
            : error.message}
        </Text>
        <Button variant="outline" onPress={() => void query.refetch()}>
          <Text>Retry</Text>
        </Button>
      </View>
    );
  }

  const first = query.data.data[0];
  return (
    <Text>
      {first
        ? `First product: ${first.title} (${query.data.meta.total} total)`
        : "No products"}
    </Text>
  );
}

// "/" → the Home tab. Temporary content; the product list comes in M5.
// No header here, so SafeAreaView adds padding for the status bar / notch
// ("top"). The bottom is already handled by the tab bar.
export default function HomeScreen() {
  return (
    <SafeAreaView edges={["top"]} className="flex-1 bg-background">
      <View className="gap-4 p-4">
        <Text variant="h3">ShopVerse</Text>
        <ApiCheck />
        {/* asChild: Link gives its onPress to our Button (like asChild on web). */}
        <Link href={paths.productDetail.getHref("demo-123")} asChild>
          <Button>
            <Text>Open a product</Text>
          </Button>
        </Link>
      </View>
    </SafeAreaView>
  );
}
