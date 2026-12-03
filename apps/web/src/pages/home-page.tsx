import { ProductStatusSchema } from "@shopverse/shared-types";

import { Button } from "@/components/ui/button";

// Temporary page for Step 9a: proves Tailwind, shadcn, the @/ alias and
// @shopverse/shared-types all work. Replaced by the product list in 9d.
export function HomePage() {
  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-4xl font-bold tracking-tight">Hello ShopVerse</h1>
      <p className="text-muted-foreground">
        Product statuses from @shopverse/shared-types:{" "}
        {ProductStatusSchema.options.join(", ")}
      </p>
      <Button onClick={() => alert("shadcn works!")}>Click me</Button>
    </main>
  );
}
