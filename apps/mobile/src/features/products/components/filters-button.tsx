import { Link } from "expo-router";

import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { paths } from "@/config/paths";

import { useProductFiltersStore } from "../store/product-filters-store";

// Opens the filter screen and shows how many filters are on: "Filters (2)".
export function FiltersButton() {
  const filters = useProductFiltersStore((state) => state.filters);
  const count = Object.values(filters).filter((v) => v !== undefined).length;

  return (
    <Link href={paths.filters.getHref()} asChild>
      <Button variant={count > 0 ? "default" : "outline"} size="sm">
        <Text>{count > 0 ? `Filters (${count})` : "Filters"}</Text>
      </Button>
    </Link>
  );
}
