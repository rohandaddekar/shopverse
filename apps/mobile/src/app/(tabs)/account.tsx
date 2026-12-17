import { Text, View } from "react-native";

// "/account" → the Account tab. Login/register come here in M8.
export default function AccountScreen() {
  return (
    <View className="flex-1 items-center justify-center">
      <Text className="text-2xl font-semibold text-foreground">Account</Text>
    </View>
  );
}
