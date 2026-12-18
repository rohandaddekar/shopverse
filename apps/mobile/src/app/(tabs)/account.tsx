import { View } from "react-native";

import { Text } from "@/components/ui/text";

// "/account" → the Account tab. Login/register come here in M8.
export default function AccountScreen() {
  return (
    <View className="flex-1 items-center justify-center">
      <Text variant="h3">Account</Text>
    </View>
  );
}
