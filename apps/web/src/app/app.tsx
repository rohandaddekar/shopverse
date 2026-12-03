import { RouterProvider } from "react-router/dom";

import { AppProviders } from "@/app/providers";
import { router } from "@/app/router";

// The root component: global providers around the router.
export function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  );
}
