import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, userEvent } from "@testing-library/react-native";
import type { ReactNode } from "react";

// Renders a component with the providers it gets in the real app. A new
// QueryClient per test = every test starts with an empty cache.
export async function renderWithProviders(ui: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: {
      // gcTime Infinity: no 5-minute cleanup timer that keeps Jest running.
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });

  await render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );

  // user = types and presses like a person (press in, press out, ...).
  return { user: userEvent.setup(), queryClient };
}
