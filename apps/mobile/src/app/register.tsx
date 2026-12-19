import { Link } from "expo-router";
import { View } from "react-native";

import { FormScreen } from "@/components/form-screen";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { paths } from "@/config/paths";
import { RegisterForm } from "@/features/auth";

// "/register"
export default function RegisterScreen() {
  return (
    <FormScreen>
      <RegisterForm />
      <View className="items-center">
        <Text variant="muted">Already have an account?</Text>
        <Link href={paths.login.getHref()} replace asChild>
          <Button variant="link">
            <Text>Log in</Text>
          </Button>
        </Link>
      </View>
    </FormScreen>
  );
}
