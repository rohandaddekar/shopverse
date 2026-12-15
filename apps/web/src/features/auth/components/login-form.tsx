import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { LoginSchema, type LoginInput } from "@shopverse/shared-types";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError } from "@/lib/api-client";

import { useLogin } from "../api/login";
import { PasswordInput } from "./password-input";
import { applyFieldErrors, getFormErrorMessage } from "../utils/form-errors";

type LoginFormProps = {
  // The page decides where to go after login; the form only logs in.
  onSuccess: () => void;
};

export function LoginForm({ onSuccess }: LoginFormProps) {
  const login = useLogin();

  // zodResolver runs the SAME LoginSchema the backend uses, on submit.
  // Types are inferred from the schema: handleSubmit gets the parsed
  // output (email already trimmed + lowercased).
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(LoginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = (values: LoginInput) => {
    login.mutate(values, {
      onSuccess,
      onError: (error) => {
        // Wrong email OR wrong password: the server doesn't say which
        // (that would tell an attacker which emails have accounts),
        // so neither do we. Form-level error, not a field error.
        if (error instanceof ApiError && error.status === 401) {
          setError("root.server", { message: "Invalid email or password" });
          return;
        }
        if (applyFieldErrors(error, setError, ["email", "password"])) return;
        setError("root.server", { message: getFormErrorMessage(error) });
      },
    });
  };

  return (
    // noValidate: let Zod validate, not the browser's own popups, so the
    // messages look the same everywhere and match the server's rules.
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
          autoComplete="current-password"
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={errors.password ? "password-error" : undefined}
          {...register("password")}
        />
        {errors.password && (
          <p id="password-error" className="text-sm text-destructive">
            {errors.password.message}
          </p>
        )}
      </div>

      <Button type="submit" disabled={login.isPending}>
        {login.isPending ? "Logging in…" : "Log in"}
      </Button>
    </form>
  );
}
