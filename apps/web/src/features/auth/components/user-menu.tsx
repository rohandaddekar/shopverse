import { Link, useLocation, useSearchParams } from "react-router";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { paths, REDIRECT_PARAM } from "@/config/paths";

import { useMe } from "../api/get-me";
import { useLogout } from "../api/logout";

// Right side of the header: who is logged in, or links to log in/register.
export function UserMenu() {
  const me = useMe();
  const logout = useLogout();

  const location = useLocation();
  const [searchParams] = useSearchParams();

  // Where to come back to after logging in: this page. But on /login or
  // /register themselves, keep the redirect we already have (otherwise
  // "Register" on the login page would set redirect=/login).
  const onAuthPage =
    location.pathname === paths.login.path ||
    location.pathname === paths.register.path;
  const redirectTo = onAuthPage
    ? searchParams.get(REDIRECT_PARAM)
    : location.pathname + location.search;

  // First load: we don't know yet. A small placeholder keeps the header
  // from jumping between "Log in" and "Hi, Rohan".
  if (me.isPending) {
    return <Skeleton className="h-8 w-32" />;
  }

  // 401 is already turned into `null` by getMe, so an error here is a real
  // problem (server down). The header shouldn't break because of it:
  // no data at all → show the logged-out links. But if a background refetch
  // failed, TanStack keeps the last good data (isError AND data), so a
  // logged-in user stays logged in instead of flickering to "Log in".
  const user = me.data ?? null;

  if (!user) {
    return (
      <nav className="flex items-center gap-2">
        <Button asChild variant="ghost">
          <Link to={paths.login.getHref(redirectTo)}>Log in</Link>
        </Button>
        <Button asChild>
          <Link to={paths.register.getHref(redirectTo)}>Register</Link>
        </Button>
      </nav>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <span className="text-sm">
        Hi, <span className="font-medium">{user.name}</span>
      </span>
      <Button
        variant="outline"
        onClick={() => logout.mutate()}
        disabled={logout.isPending}
      >
        {logout.isPending ? "Logging out…" : "Log out"}
      </Button>
      {/* The cookies are httpOnly, so if the server call failed we are
          still logged in: say so instead of failing silently. */}
      {logout.isError && (
        <span role="alert" className="text-xs text-destructive">
          Couldn't log out, try again
        </span>
      )}
    </div>
  );
}
