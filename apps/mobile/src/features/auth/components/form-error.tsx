import { View } from "react-native";

import { Text } from "@/components/ui/text";

// Form-level error box (wrong password, server unreachable, ...).
export function FormError({ message }: { message?: string }) {
  if (!message) return null;

  return (
    <View
      role="alert"
      className="border-destructive/50 bg-destructive/10 rounded-md border px-3 py-2"
    >
      <Text aria-live="polite" className="text-destructive text-sm">
        {message}
      </Text>
    </View>
  );
}
