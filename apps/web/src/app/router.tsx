import { createBrowserRouter } from "react-router";

import { RootLayout } from "@/app/layouts/root-layout";
import { paths } from "@/config/paths";
import { GuestRoute } from "@/features/auth";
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
    path: paths.home.path,
    element: <RootLayout />,
    children: [
      { index: true, element: <ProductsPage /> },
      { path: paths.productDetail.path, element: <ProductDetailPage /> },
      {
        // Pathless layout route: no URL of its own, it only wraps its
        // children. Logged-in users never see these pages.
        element: <GuestRoute />,
        children: [
          { path: paths.login.path, element: <LoginPage /> },
          { path: paths.register.path, element: <RegisterPage /> },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
