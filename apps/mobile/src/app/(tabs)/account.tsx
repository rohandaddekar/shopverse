import { View } from "react-native";

import { Text } from "@/components/ui/text";
import { AccountSection } from "@/features/auth";
import { ThemePicker } from "@/features/theme";

// "/account" → the Account tab. Thin route: the logic lives in the features.
// No title here: the tab's header already says "Account".
export default function AccountScreen() {
  return (
    <View className="flex-1 gap-8 p-4">
      <AccountSection />
      <View className="gap-2">
        <Text variant="large">Appearance</Text>
        <ThemePicker />
      </View>
    </View>
  );
}
