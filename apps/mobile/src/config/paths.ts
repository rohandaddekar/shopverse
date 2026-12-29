import type { Href } from "expo-router";

// Every screen URL of the app, defined once (same idea as web's paths.ts).
// With Expo Router the FILES are the routes (src/app/...), so there is no
// "path" pattern here, only getHref: the URL a <Link> or router.push() goes to.
// `Href` comes from typed routes: a URL that doesn't match a route file is a
// type error, so this file is checked against src/app/ on every typecheck.
// Route groups like (tabs) are not part of the URL.
export const paths = {
  home: {
    getHref: (): Href => "/",
  },
  filters: {
    getHref: (): Href => "/filters",
  },
  account: {
    getHref: (): Href => "/account",
  },
  login: {
    getHref: (): Href => "/login",
  },
  register: {
    getHref: (): Href => "/register",
  },
  productDetail: {
    getHref: (id: string): Href => `/products/${encodeURIComponent(id)}`,
  },
} as const;
