import { zodResolver } from "@hookform/resolvers/zod";
import { LoginSchema, type LoginInput } from "@shopverse/shared-types";
import { useForm } from "react-hook-form";
import { View } from "react-native";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { ApiError } from "@/lib/api-client";

import { useLogin } from "../api/login";
import { applyFieldErrors, getFormErrorMessage } from "../utils/form-errors";
import { FormError } from "./form-error";

// Same schema and same error mapping as web's LoginForm; only the UI differs.
// No navigation here: the guest-only routes (M8c) redirect once a user exists.
export function LoginForm() {
  const login = useLogin();

  const {
    control,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = (values: LoginInput) => {
    // The keyboard's "Go" key also submits, and it ignores the button's
    // `disabled`. (On web the browser blocks Enter for us.)
    if (login.isPending) return;

    login.mutate(values, {
      onError: (error) => {
        // Wrong email OR wrong password: the server doesn't say which.
        if (error instanceof ApiError && error.status === 401) {
          setError("root.server", { message: "Invalid email or password" });
          return;
        }
        if (applyFieldErrors(error, setError, ["email", "password"])) return;
        setError("root.server", { message: getFormErrorMessage(error) });
      },
    });
  };

  // handleSubmit validates first, then calls onSubmit with the parsed values.
  const submit = () => void handleSubmit(onSubmit)();

  return (
    // No <form> on native: the button's onPress and the keyboard's "Go" key
    // both call handleSubmit.
    <View className="gap-4">
      <FormError message={errors.root?.server?.message} />

      <FormField
        control={control}
        name="email"
        label="Email"
        inputMode="email" // keyboard with "@" and "."
        autoComplete="email" // password manager / autofill
        autoCapitalize="none"
        autoCorrect={false}
        enterKeyHint="next"
        submitBehavior="submit" // keep the keyboard open while moving on
        onSubmitEditing={() => setFocus("password")}
      />
      <FormField
        control={control}
        name="password"
        label="Password"
        password
        autoComplete="current-password"
        enterKeyHint="go"
        onSubmitEditing={submit}
      />

      <Button onPress={submit} disabled={login.isPending}>
        <Text>{login.isPending ? "Logging in…" : "Log in"}</Text>
      </Button>
    </View>
  );
}
