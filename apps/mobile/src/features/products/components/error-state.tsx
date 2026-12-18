import { View } from "react-native";

import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

// Error message + Retry button, used by the list and the detail screen.
// Lives in the feature (only products uses it); promote it to
// src/components/ when a second feature needs it.
export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <View className="items-center gap-3 p-6">
      <Text className="text-center text-destructive">{message}</Text>
      <Button variant="outline" onPress={onRetry}>
        <Text>Retry</Text>
      </Button>
    </View>
  );
}
