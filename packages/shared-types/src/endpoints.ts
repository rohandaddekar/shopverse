// The ONE place that knows the URLs of our API. Two shapes, because the two
// sides need different things:
//   *_ROUTES  → Express: a mount path plus patterns ("/:id")
//   endpoints → web + mobile: the full path to call ("/products/abc123")
//
// Not covered: apps/gateway/nginx.conf can't import TypeScript, so a new
// service still needs its own `location` there. And renaming a path is a
// breaking change even though it's one edit here: apps already installed on
// phones keep calling the old one.

// Every API path starts with this. Clients put it in their base URL.
export const API_PREFIX = "/api";

// ── Server side (Express) ─────────────────────────────────────────────────
export const USER_ROUTES = {
  base: "/users",
  register: "/register",
  login: "/login",
  refresh: "/refresh",
  logout: "/logout",
  me: "/me",
} as const;

export const PRODUCT_ROUTES = {
  base: "/products",
  list: "/", // also POST (create)
  byId: "/:id",
} as const;

export const CATEGORY_ROUTES = {
  base: "/categories",
  list: "/",
} as const;

// ── Client side (web + mobile) ────────────────────────────────────────────
// Relative to the client's base URL, which already ends with API_PREFIX.
export const endpoints = {
  users: {
    register: `${USER_ROUTES.base}${USER_ROUTES.register}`,
    login: `${USER_ROUTES.base}${USER_ROUTES.login}`,
    refresh: `${USER_ROUTES.base}${USER_ROUTES.refresh}`,
    logout: `${USER_ROUTES.base}${USER_ROUTES.logout}`,
    me: `${USER_ROUTES.base}${USER_ROUTES.me}`,
  },
  products: {
    list: PRODUCT_ROUTES.base,
    detail: (id: string): string =>
      `${PRODUCT_ROUTES.base}/${encodeURIComponent(id)}`,
  },
  categories: {
    list: CATEGORY_ROUTES.base,
  },
} as const;
