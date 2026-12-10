import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api-client";

// One QueryClient for the whole app = one shared cache of server data.
// Lives in lib/ (not inside a component) so non-React code can use it too,
// e.g. the api-client clearing the cache when the session expires (9f).
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // data counts as "fresh" for 30s → no refetch on every mount
      // Retry a failed request once (not 3x) before showing the error, but
      // never retry a 4xx: a 404 or 400 gives the same answer every time.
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
