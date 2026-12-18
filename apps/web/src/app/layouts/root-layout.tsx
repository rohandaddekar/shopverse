import { Link, Outlet, ScrollRestoration } from "react-router";

import { paths } from "@/config/paths";
import { UserMenu } from "@/features/auth";
import { ThemeToggle } from "@/features/theme";

// The frame around every page: header on top, the current route's page in
// <Outlet />. UserMenu shows the current user, or log in/register links.
export function RootLayout() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link
            to={paths.home.getHref()}
            className="text-lg font-bold tracking-tight"
          >
            ShopVerse
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <UserMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Outlet />
      </main>

      {/* New page → scroll to top; Back button → restore old scroll position. */}
      <ScrollRestoration />
    </div>
  );
}
