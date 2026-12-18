import { View } from "react-native";

import { Text } from "@/components/ui/text";
import { ThemePicker } from "@/features/theme";

// "/account" → the Account tab. Login/register come here in M8.
export default function AccountScreen() {
  return (
    <View className="flex-1 gap-6 p-4">
      <Text variant="h3">Account</Text>
      <View className="gap-2">
        <Text variant="large">Appearance</Text>
        <ThemePicker />
      </View>
    </View>
  );
}
