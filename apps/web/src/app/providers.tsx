import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import type { ReactNode } from "react";

import { handleSessionExpired } from "@/features/auth";
import { ThemeSync } from "@/features/theme";
import { setSessionExpiredHandler } from "@/lib/api-client";
import { queryClient } from "@/lib/query-client";

// Wiring (app/ is the only layer allowed to know both sides): when the
// api-client finds the session is over, the auth feature forgets the user.
// Module level = runs once at startup, before the first request.
setSessionExpiredHandler(() => handleSessionExpired(queryClient));

// Every app-wide React provider, in one place. New global providers
// (theme, toasts, ...) are added here, not in main.tsx.
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeSync />
      {children}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}
