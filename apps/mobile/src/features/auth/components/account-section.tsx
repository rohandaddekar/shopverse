import { colors } from "@shopverse/design-tokens";
import { Link } from "expo-router";
import { ActivityIndicator, View } from "react-native";

import { ErrorState } from "@/components/error-state";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { paths } from "@/config/paths";
import { useColorScheme } from "@/hooks/use-color-scheme";

import { useMe } from "../api/get-me";
import { useLogout } from "../api/logout";

// Who is logged in + log out, or the way to log in (web: UserMenu).
export function AccountSection() {
  const me = useMe();
  const logout = useLogout();
  const colorScheme = useColorScheme();

  // First load after opening the app: we don't know yet.
  if (me.isPending) {
    return (
      <ActivityIndicator
        className="py-6"
        color={colors[colorScheme].primary}
        aria-label="Loading account"
      />
    );
  }

  // Server unreachable and no user in the cache. Don't show "Log in" here:
  // the user may well be logged in, we just couldn't ask.
  if (me.isLoadingError) {
    return (
      <ErrorState
        message="Couldn't load your account."
        onRetry={() => void me.refetch()}
      />
    );
  }

  if (!me.data) {
    return (
      <View className="gap-3">
        <Text variant="muted">Log in to see your account.</Text>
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
      </View>
    );
  }

  return (
    <View className="gap-3">
      <View>
        <Text variant="large">{me.data.name}</Text>
        <Text variant="muted">{me.data.email}</Text>
      </View>
      {/* No error message needed: logout always works on this phone, even
          when the server can't be reached (see api/logout.ts). */}
      <Button
        variant="outline"
        onPress={() => logout.mutate()}
        disabled={logout.isPending}
      >
        <Text>{logout.isPending ? "Logging out…" : "Log out"}</Text>
      </Button>
    </View>
  );
}
