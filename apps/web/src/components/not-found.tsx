import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { paths } from "@/config/paths";

type NotFoundProps = {
  title?: string;
  message?: string;
};

// Shared "nothing here" screen. Used by the catch-all route (unknown URL)
// and by features when the API answers 404 (e.g. a deleted product).
export function NotFound({
  title = "Page not found",
  message = "The page you're looking for doesn't exist or has moved.",
}: NotFoundProps) {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      {/* React 19 moves <title> into <head> for us. */}
      <title>{`${title} | ShopVerse`}</title>
      <p className="text-6xl font-bold text-muted-foreground">404</p>
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      <p className="text-muted-foreground">{message}</p>
      <Button asChild>
        <Link to={paths.home.getHref()}>Browse products</Link>
      </Button>
    </div>
  );
}
