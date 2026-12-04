import { createBrowserRouter } from "react-router";

import { RootLayout } from "@/app/layouts/root-layout";
import { ProductsPage } from "@/pages/products-page";

// All routes in one place. Pages render inside RootLayout's <Outlet />.
// 9f adds /products/:id and a catch-all 404; 9g adds /login and /register.
export const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    children: [{ index: true, element: <ProductsPage /> }],
  },
]);
