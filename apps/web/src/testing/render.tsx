import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";

// Renders a component with the providers it gets in the real app.
//   MemoryRouter   → a router that keeps the URL in memory (`url` = start)
//   new QueryClient → every test starts with an empty cache
// retry: false, so error states show up at once instead of after a retry.
export function renderWithProviders(ui: ReactNode, { url = "/" } = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[url]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

  // user = types and clicks like a person (focus, key events, ...).
  return { user: userEvent.setup(), queryClient };
}
