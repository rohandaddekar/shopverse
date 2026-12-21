import type { QueryClient } from "@tanstack/react-query";

import { authKeys } from "./auth-keys";

// Forget everything we cached about the logged-in user (same as web).
export function clearSession(queryClient: QueryClient): void {
  // 1. "Who am I?" → nobody. No request needed.
  queryClient.setQueryData(authKeys.me(), null);
  // 2. Drop all other data loaded while logged in (later: cart, orders), so
  //    the next person on this phone never sees it.
  void queryClient.resetQueries({
    predicate: (query) => query.queryKey[0] !== authKeys.all[0],
  });
}

// Called by the api-client when a refresh fails with 401 (it has already
// deleted the tokens from SecureStore).
export function handleSessionExpired(queryClient: QueryClient): void {
  // Cold start with dead tokens: `me` is still loading (undefined), nothing
  // was shown yet, so there is nothing to clean up (getMe returns null).
  const wasLoggedIn = queryClient.getQueryData(authKeys.me()) != null;
  if (wasLoggedIn) clearSession(queryClient);
}
