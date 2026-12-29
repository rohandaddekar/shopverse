import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo } from "react";
import { useController, useForm } from "react-hook-form";
import { View } from "react-native";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

import { useCategories } from "../api/get-categories";
import { useProductFiltersStore } from "../store/product-filters-store";
import { toCategorySections } from "../utils/category-sections";
import { FiltersFormSchema, toPaise, toRupees } from "../utils/filters-form";
import { CategoryPicker } from "./category-picker";

// The form keeps its own draft. The store (and so the product list) changes
// only on "Show products"; going back without it changes nothing.
export function FiltersForm({ onDone }: { onDone: () => void }) {
  const filters = useProductFiltersStore((state) => state.filters);
  const setFilters = useProductFiltersStore((state) => state.setFilters);
  const categories = useCategories();
  const sections = useMemo(
    () => toCategorySections(categories.data ?? []),
    [categories.data],
  );

  const { control, handleSubmit, setFocus } = useForm({
    resolver: zodResolver(FiltersFormSchema),
    defaultValues: {
      categoryId: filters.categoryId ?? "",
      min: toRupees(filters.minPrice),
      max: toRupees(filters.maxPrice),
    },
  });
  const { field: category } = useController({ control, name: "categoryId" });

  const submit = () =>
    void handleSubmit(({ categoryId, min, max }) => {
      setFilters({
        categoryId: categoryId || undefined,
        minPrice: toPaise(min),
        maxPrice: toPaise(max),
      });
      onDone();
    })();

  const clear = () => {
    setFilters({});
    onDone();
  };

  return (
    <View className="flex-1">
      {/* Above the list, not below it: the keyboard never covers it. */}
      <View className="gap-4 border-b border-border p-4">
        <View className="flex-row gap-3">
          <View className="flex-1">
            <FormField
              control={control}
              name="min"
              label="Min price (₹)"
              inputMode="decimal"
              enterKeyHint="next"
              submitBehavior="submit"
              onSubmitEditing={() => setFocus("max")}
            />
          </View>
          <View className="flex-1">
            <FormField
              control={control}
              name="max"
              label="Max price (₹)"
              inputMode="decimal"
              enterKeyHint="done"
            />
          </View>
        </View>
        <View className="flex-row gap-3">
          <Button variant="outline" className="flex-1" onPress={clear}>
            <Text>Clear</Text>
          </Button>
          <Button className="flex-1" onPress={submit}>
            <Text>Show products</Text>
          </Button>
        </View>
      </View>

      <CategoryPicker
        sections={sections}
        isPending={categories.isPending}
        isError={categories.isLoadingError}
        onRetry={() => void categories.refetch()}
        value={category.value}
        onChange={category.onChange}
      />
    </View>
  );
}
