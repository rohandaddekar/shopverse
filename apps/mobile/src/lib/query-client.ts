import { focusManager, QueryClient } from "@tanstack/react-query";
import { AppState } from "react-native";

import { ApiError } from "@/lib/api-client";

// One QueryClient for the whole app = one shared cache of server data
// (same settings as web).
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // "fresh" for 30s → no refetch on every mount
      // Retry once, but never a 4xx (a 404 gives the same answer every time).
      retry: (failureCount, error) => {
        if (
          error instanceof ApiError &&
          error.status >= 400 &&
          error.status < 500
        ) {
          return false;
        }
        return failureCount < 1;
      },
    },
  },
});

// On web, TanStack Query refetches stale data when the browser tab gets focus
// again (window "visibilitychange"). A phone has no window/tabs: the
// equivalent is the app coming back to the foreground (AppState "active").
// Without this, refetch-on-focus silently never happens on mobile.
focusManager.setEventListener((handleFocus) => {
  const subscription = AppState.addEventListener("change", (state) => {
    handleFocus(state === "active");
  });
  return () => subscription.remove();
});
