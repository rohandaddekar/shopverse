import { cn } from "cn";
import { LoaderCircle } from "lucide-react";

// Only decoration (hidden from screen readers): put a text next to it that
// says what is loading.
function Spinner({ className }: { className?: string }) {
  return (
    <LoaderCircle
      aria-hidden
      className={cn("size-4 animate-spin", className)}
    />
  );
}

export { Spinner };
