import { zodResolver } from "@hookform/resolvers/zod";
import { RegisterSchema } from "@shopverse/shared-types";
import { useForm } from "react-hook-form";
import { View } from "react-native";
import { z } from "zod";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { ApiError } from "@/lib/api-client";

import { useRegister } from "../api/register";
import { applyFieldErrors, getFormErrorMessage } from "../utils/form-errors";
import { FormError } from "./form-error";

// Form-only field: confirmPassword catches typos and is never sent to the
// API. All other rules come from the shared RegisterSchema (same as web).
const RegisterFormSchema = RegisterSchema.extend({
  confirmPassword: z.string().min(1, "Please confirm your password"),
}).refine((values) => values.password === values.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"], // show it under the confirm field
});

type RegisterFormValues = z.infer<typeof RegisterFormSchema>;

export function RegisterForm() {
  const registerUser = useRegister();

  const {
    control,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(RegisterFormSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });

  const onSubmit = ({ name, email, password }: RegisterFormValues) => {
    if (registerUser.isPending) return; // see LoginForm

    registerUser.mutate(
      { name, email, password },
      {
        onError: (error) => {
          // 409 = email already taken: only the server can know this.
          if (error instanceof ApiError && error.status === 409) {
            setError(
              "email",
              { type: "server", message: "This email is already registered" },
              { shouldFocus: true },
            );
            return;
          }
          if (
            applyFieldErrors(error, setError, ["name", "email", "password"])
          ) {
            return;
          }
          setError("root.server", { message: getFormErrorMessage(error) });
        },
      },
    );
  };

  // handleSubmit validates first, then calls onSubmit with the parsed values.
  const submit = () => void handleSubmit(onSubmit)();

  return (
    <View className="gap-4">
      <FormError message={errors.root?.server?.message} />

      <FormField
        control={control}
        name="name"
        label="Name"
        autoComplete="name"
        autoCapitalize="words"
        enterKeyHint="next"
        submitBehavior="submit"
        onSubmitEditing={() => setFocus("email")}
      />
      <FormField
        control={control}
        name="email"
        label="Email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        enterKeyHint="next"
        submitBehavior="submit"
        onSubmitEditing={() => setFocus("password")}
      />
      <FormField
        control={control}
        name="password"
        label="Password"
        hint="At least 8 characters."
        password
        autoComplete="new-password"
        // After the first submit, typing here re-checks the confirm field.
        deps={["confirmPassword"]}
        enterKeyHint="next"
        submitBehavior="submit"
        onSubmitEditing={() => setFocus("confirmPassword")}
      />
      <FormField
        control={control}
        name="confirmPassword"
        label="Confirm password"
        password
        autoComplete="new-password"
        enterKeyHint="go"
        onSubmitEditing={submit}
      />

      <Button onPress={submit} disabled={registerUser.isPending}>
        <Text>
          {registerUser.isPending ? "Creating account…" : "Create account"}
        </Text>
      </Button>
    </View>
  );
}
