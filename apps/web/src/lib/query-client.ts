import { QueryClient } from "@tanstack/react-query";

// One QueryClient for the whole app = one shared cache of server data.
// Lives in lib/ (not inside a component) so non-React code can use it too,
// e.g. the api-client clearing the cache when the session expires (9f).
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // data counts as "fresh" for 30s → no refetch on every mount
      retry: 1, // retry a failed request once (not 3x) before showing the error
    },
  },
});
