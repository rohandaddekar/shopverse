// Every URL of the app, defined once. Rename a route here and the router,
// every <Link> and every redirect follow.
//   path    → the pattern the ROUTER matches ("/products/:id")
//   getHref → the real URL a LINK goes to ("/products/abc123")
// Shared code (like lib/): it must never import from features.

// Query param that carries "where to go after login": /login?redirect=/products/abc
export const REDIRECT_PARAM = "redirect";

// "/login" or "/login?redirect=%2Fproducts%2Fabc". "/" is the default target,
// so it needs no param. The value is NOT trusted here: whoever READS it
// (GuestRoute) must check it with getSafeRedirect.
function withRedirect(path: string, redirectTo?: string | null): string {
  if (!redirectTo || redirectTo === "/") return path;
  return `${path}?${new URLSearchParams({ [REDIRECT_PARAM]: redirectTo })}`;
}

export const paths = {
  home: {
    path: "/",
    getHref: () => "/",
  },
  productDetail: {
    path: "/products/:id",
    getHref: (id: string) => `/products/${encodeURIComponent(id)}`,
  },
  login: {
    path: "/login",
    getHref: (redirectTo?: string | null) => withRedirect("/login", redirectTo),
  },
  register: {
    path: "/register",
    getHref: (redirectTo?: string | null) =>
      withRedirect("/register", redirectTo),
  },
} as const;
