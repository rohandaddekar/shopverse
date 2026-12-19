import { Link } from "expo-router";
import { View } from "react-native";

import { FormScreen } from "@/components/form-screen";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { paths } from "@/config/paths";
import { LoginForm } from "@/features/auth";

// "/login". Outside (tabs), so it opens on top of the tab bar.
export default function LoginScreen() {
  return (
    <FormScreen>
      <LoginForm />
      <View className="items-center">
        <Text variant="muted">New to ShopVerse?</Text>
        {/* replace: swap login for register instead of stacking them, so
            "back" leaves the auth screens in one step. */}
        <Link href={paths.register.getHref()} replace asChild>
          <Button variant="link">
            <Text>Create an account</Text>
          </Button>
        </Link>
      </View>
    </FormScreen>
  );
}
