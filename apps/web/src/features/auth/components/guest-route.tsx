import { Navigate, Outlet, useSearchParams } from "react-router";

import { Spinner } from "@/components/ui/spinner";
import { REDIRECT_PARAM } from "@/config/paths";

import { useMe } from "../api/get-me";
import { getSafeRedirect } from "../utils/redirect";

// Layout route for pages that only make sense when logged OUT
// (/login, /register). A logged-in user is sent to ?redirect= (or "/").
//
// This is also what redirects after a successful login/register:
// useLogin/useRegister write the user into the `me` cache, this component
// re-renders with `me.data` set and navigates. One rule, one place:
// "logged in → you don't belong on this page".
export function GuestRoute() {
  const me = useMe();
  const [searchParams] = useSearchParams();

  // Don't know yet (first load): a spinner instead of flashing the form for a
  // user who is about to be redirected. The header's UserMenu shares the same
  // cached query.
  if (me.isPending) {
    return (
      <div role="status" className="flex justify-center py-12">
        <Spinner className="size-6" />
        <span className="sr-only">Loading...</span>
      </div>
    );
  }

  if (me.data) {
    return (
      <Navigate
        to={getSafeRedirect(searchParams.get(REDIRECT_PARAM))}
        // replace: Back must not return to /login (it would redirect again).
        replace
      />
    );
  }

  return <Outlet />;
}
