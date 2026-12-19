import { Link } from "expo-router";
import { View } from "react-native";

import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { paths } from "@/config/paths";
import { useLogout, useMe } from "@/features/auth";
import { ThemePicker } from "@/features/theme";

// TEMPORARY (M8b): opens the login/register screens. Replaced in M8c.
function AuthCheck() {
  const me = useMe();
  const logout = useLogout();

  const status = me.isPending
    ? "Loading..."
    : me.isError
      ? `Error: ${me.error.message}`
      : me.data
        ? `Logged in as ${me.data.name} (${me.data.role})`
        : "Logged out";

  return (
    <View className="gap-2">
      <Text variant="large">{status}</Text>
      <Link href={paths.login.getHref()} asChild>
        <Button>
          <Text>Log in</Text>
        </Button>
      </Link>
      <Link href={paths.register.getHref()} asChild>
        <Button variant="outline">
          <Text>Create account</Text>
        </Button>
      </Link>
      <Button variant="outline" onPress={() => logout.mutate()}>
        <Text>Log out</Text>
      </Button>
    </View>
  );
}

// "/account" → the Account tab.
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
