import { Link, useNavigate } from "react-router";

import { LoginForm } from "@/features/auth";

// Thin page: layout + where to go after success. The form does the work.
export function LoginPage() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6 py-8">
      <title>Log in | ShopVerse</title>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">Log in</h1>
        <p className="text-sm text-muted-foreground">
          New to ShopVerse?{" "}
          <Link to="/register" className="font-medium underline">
            Create an account
          </Link>
        </p>
      </div>
      {/* replace: the Back button shouldn't land on the login form again. */}
      <LoginForm onSuccess={() => void navigate("/", { replace: true })} />
    </div>
  );
}
