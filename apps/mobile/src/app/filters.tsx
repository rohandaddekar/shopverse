import { useRouter } from "expo-router";

import { SheetContent } from "@/components/sheet-content";
import { Text } from "@/components/ui/text";
import { FILTERS_SHEET_HEIGHT } from "@/config/layout";
import { paths } from "@/config/paths";
import { FiltersForm } from "@/features/products";

// "/filters" → a bottom sheet on top of Home (see _layout.tsx). Thin route:
// it only knows where to go when the form is done.
export default function FiltersScreen() {
  const router = useRouter();

  return (
    <SheetContent sheetHeight={FILTERS_SHEET_HEIGHT}>
      <Text variant="h4" className="px-4 pt-5">
        Filters
      </Text>
      {/* dismissTo: back to the Home below us, not a second Home on top. */}
      <FiltersForm onDone={() => router.dismissTo(paths.home.getHref())} />
    </SheetContent>
  );
}
