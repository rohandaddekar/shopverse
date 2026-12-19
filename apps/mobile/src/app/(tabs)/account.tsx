import { View } from "react-native";

import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useLogin, useLogout, useMe, useRegister } from "@/features/auth";
import { ThemePicker } from "@/features/theme";

// TEMPORARY (M8a): tests the auth hooks without a form. Removed in M8c.
const TEST_USER = {
  name: "Mobile Test",
  email: "m8a@example.com",
  password: "password123",
};

function AuthCheck() {
  const me = useMe();
  const login = useLogin();
  const register = useRegister();
  const logout = useLogout();

  const status = me.isPending
    ? "Loading..."
    : me.isError
      ? `Error: ${me.error.message}`
      : me.data
        ? `Logged in as ${me.data.name} (${me.data.role})`
        : "Logged out";
  const error = register.error ?? login.error ?? logout.error;

  return (
    <View className="gap-2">
      <Text variant="large">{status}</Text>
      {error && <Text className="text-destructive">{error.message}</Text>}
      <Button onPress={() => register.mutate(TEST_USER)}>
        <Text>Register test user</Text>
      </Button>
      <Button onPress={() => login.mutate(TEST_USER)}>
        <Text>Log in test user</Text>
      </Button>
      <Button variant="outline" onPress={() => logout.mutate()}>
        <Text>Log out</Text>
      </Button>
    </View>
  );
}

// "/account" → the Account tab. Login/register come here in M8.
export default function AccountScreen() {
  return (
    <View className="flex-1 gap-6 p-4">
      <Text variant="h3">Account</Text>
      <AuthCheck />
      <View className="gap-2">
        <Text variant="large">Appearance</Text>
        <ThemePicker />
      </View>
    </View>
  );
}
