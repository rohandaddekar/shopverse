import type { QueryClient } from "@tanstack/react-query";

import { authKeys } from "./auth-keys";

// Forget everything about the logged-in user. Used by logout AND by
// "session expired" (refresh failed), so both clean up the same way.
export function clearSession(queryClient: QueryClient): void {
  // 1. We know the answer to "who am I?" now: nobody. No GET /me needed.
  queryClient.setQueryData(authKeys.me(), null);
  // 2. Forget everything else that was loaded while logged in. Later there
  //    will be user-specific data (cart, orders) the next person on this
  //    browser must not see. resetQueries (not clear()) also tells the
  //    components on screen: inactive queries are emptied, visible ones
  //    (e.g. the product list) refetch as "logged out".
  void queryClient.resetQueries({
    predicate: (query) => query.queryKey[0] !== authKeys.all[0],
  });
}

// Called by the api-client when a refresh fails with 401.
export function handleSessionExpired(queryClient: QueryClient): void {
  // A guest (never logged in) also gets here on every page load:
  // GET /me → 401 → refresh → 401 (no cookie). Nothing to clean up then,
  // and resetting would refetch the product list for nothing.
  const wasLoggedIn = queryClient.getQueryData(authKeys.me()) != null;
  if (wasLoggedIn) clearSession(queryClient);
}
