import { createBrowserRouter } from "react-router";

import { RootLayout } from "@/app/layouts/root-layout";
import { NotFoundPage } from "@/pages/not-found-page";
import { ProductDetailPage } from "@/pages/product-detail-page";
import { ProductsPage } from "@/pages/products-page";

// All routes in one place. Pages render inside RootLayout's <Outlet />.
// "*" catches every unknown URL; it sits INSIDE RootLayout so the header
// stays visible on the 404 page. 9g adds /login and /register.
export const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    children: [
      { index: true, element: <ProductsPage /> },
      { path: "products/:id", element: <ProductDetailPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
