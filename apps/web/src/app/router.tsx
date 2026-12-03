import { createBrowserRouter } from "react-router";

import { HomePage } from "@/pages/home-page";

// All routes in one place. Step 9d adds the layout, product detail,
// login, register and 404 routes.
export const router = createBrowserRouter([
  {
    path: "/",
    element: <HomePage />,
  },
]);
