import { Link, useNavigate } from "react-router";

import { RegisterForm } from "@/features/auth";

export function RegisterPage() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-6 py-8">
      <title>Create an account | ShopVerse</title>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">Create an account</h1>
        <p className="text-sm text-muted-foreground">
          Already have one?{" "}
          <Link to="/login" className="font-medium underline">
            Log in
          </Link>
        </p>
      </div>
      <RegisterForm onSuccess={() => void navigate("/", { replace: true })} />
    </div>
  );
}
