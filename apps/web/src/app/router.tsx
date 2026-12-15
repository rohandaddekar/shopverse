import { createBrowserRouter } from "react-router";

import { RootLayout } from "@/app/layouts/root-layout";
import { LoginPage } from "@/pages/login-page";
import { NotFoundPage } from "@/pages/not-found-page";
import { ProductDetailPage } from "@/pages/product-detail-page";
import { ProductsPage } from "@/pages/products-page";
import { RegisterPage } from "@/pages/register-page";

// All routes in one place. Pages render inside RootLayout's <Outlet />.
// "*" catches every unknown URL; it sits INSIDE RootLayout so the header
// stays visible on the 404 page.
export const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    children: [
      { index: true, element: <ProductsPage /> },
      { path: "products/:id", element: <ProductDetailPage /> },
      { path: "login", element: <LoginPage /> },
      { path: "register", element: <RegisterPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
