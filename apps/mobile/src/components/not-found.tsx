import { Link } from "expo-router";
import { View } from "react-native";

import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { paths } from "@/config/paths";

type NotFoundProps = {
  title?: string;
  message?: string;
};

// Shared "doesn't exist" screen content (same role as web's not-found.tsx).
// Used by the route (invalid id) and by the products feature (API 404).
export function NotFound({
  title = "Not found",
  message = "The page you're looking for doesn't exist.",
}: NotFoundProps) {
  return (
    <View className="flex-1 items-center justify-center gap-3 p-6">
      <Text variant="h3" className="text-center">
        {title}
      </Text>
      <Text variant="muted" className="text-center">
        {message}
      </Text>
      {/* dismissTo: if Home is already in the stack (normal case), go BACK to
          it instead of pushing a second Home on top. Opened via a deep link
          (no Home behind us)? Then it replaces this screen with Home. */}
      <Link href={paths.home.getHref()} dismissTo asChild>
        <Button variant="outline">
          <Text>Back to products</Text>
        </Button>
      </Link>
    </View>
  );
}
