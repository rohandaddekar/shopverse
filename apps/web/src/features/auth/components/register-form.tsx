import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { RegisterSchema } from "@shopverse/shared-types";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api-client";

import { useRegister } from "../api/register";
import { PasswordInput } from "./password-input";
import { applyFieldErrors, getFormErrorMessage } from "../utils/form-errors";

// The FORM has one field more than the API: confirmPassword. It only exists
// to catch typos in the browser, so it lives here, not in shared-types,
// and it is never sent to the server. The API rules still come from the
// shared RegisterSchema (extend = same rules + the extra field).
const RegisterFormSchema = RegisterSchema.extend({
  confirmPassword: z.string().min(1, "Please confirm your password"),
}).refine((values) => values.password === values.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"], // show it under the confirm field
});

type RegisterFormValues = z.infer<typeof RegisterFormSchema>;

type RegisterFormProps = {
  onSuccess: () => void;
};

export function RegisterForm({ onSuccess }: RegisterFormProps) {
  // Named registerUser so it doesn't clash with react-hook-form's `register`.
  const registerUser = useRegister();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(RegisterFormSchema),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });

  const onSubmit = ({ name, email, password }: RegisterFormValues) => {
    // Pick the API fields explicitly: confirmPassword stays in the browser.
    registerUser.mutate(
      { name, email, password },
      {
        onSuccess,
        onError: (error) => {
          // 409 = email already taken. Only the server can know this
          // (Zod can't check the database), and it belongs to one field.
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

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="flex flex-col gap-4"
    >
      {errors.root?.server && (
        <p
          role="alert"
          className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {errors.root.server.message}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          autoComplete="name"
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? "name-error" : undefined}
          {...register("name")}
        />
        {errors.name && (
          <p id="name-error" className="text-sm text-destructive">
            {errors.name.message}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />
        {errors.email && (
          <p id="email-error" className="text-sm text-destructive">
            {errors.email.message}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Password</Label>
        <PasswordInput
          id="password"
          // "new-password" tells password managers to suggest a strong one.
          autoComplete="new-password"
          aria-invalid={errors.password ? true : undefined}
          aria-describedby="password-hint"
          // deps: after the first submit, typing here re-checks the confirm
          // field too, so "Passwords don't match" disappears as soon as
          // they match again (without deps, only the edited field updates).
          {...register("password", { deps: ["confirmPassword"] })}
        />
        <p
          id="password-hint"
          className={
            errors.password
              ? "text-sm text-destructive"
              : "text-sm text-muted-foreground"
          }
        >
          {errors.password?.message ?? "At least 8 characters."}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="confirmPassword">Confirm password</Label>
        <PasswordInput
          id="confirmPassword"
          autoComplete="new-password"
          aria-invalid={errors.confirmPassword ? true : undefined}
          aria-describedby={
            errors.confirmPassword ? "confirmPassword-error" : undefined
          }
          {...register("confirmPassword")}
        />
        {errors.confirmPassword && (
          <p id="confirmPassword-error" className="text-sm text-destructive">
            {errors.confirmPassword.message}
          </p>
        )}
      </div>

      <Button type="submit" disabled={registerUser.isPending}>
        {registerUser.isPending ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
