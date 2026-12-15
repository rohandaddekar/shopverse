import { Link, useSearchParams } from "react-router";

import { paths, REDIRECT_PARAM } from "@/config/paths";
import { LoginForm } from "@/features/auth";

// Thin page: layout + links. Redirecting after login is GuestRoute's job.
export function LoginPage() {
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get(REDIRECT_PARAM);

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6 py-8">
      <title>Log in | ShopVerse</title>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">Log in</h1>
        <p className="text-sm text-muted-foreground">
          New to ShopVerse? {/* Keep ?redirect= when switching to register. */}
          <Link
            to={paths.register.getHref(redirectTo)}
            className="font-medium underline"
          >
            Create an account
          </Link>
        </p>
      </div>
      <LoginForm />
    </div>
  );
}
