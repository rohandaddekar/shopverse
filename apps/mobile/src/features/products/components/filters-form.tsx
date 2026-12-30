import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useController, useForm } from "react-hook-form";
import { Keyboard, ScrollView, View } from "react-native";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

import { useCategories } from "../api/get-categories";
import { useProductFiltersStore } from "../store/product-filters-store";
import { toCategorySections } from "../utils/category-sections";
import { FiltersFormSchema, toPaise, toRupees } from "../utils/filters-form";
import { CategoryPicker } from "./category-picker";
import { CategorySelect } from "./category-select";

// The form keeps its own draft. The store (and so the product list) changes
// only on "Apply"; going back without it changes nothing.
export function FiltersForm({ onDone }: { onDone: () => void }) {
  const filters = useProductFiltersStore((state) => state.filters);
  const setFilters = useProductFiltersStore((state) => state.setFilters);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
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

  const selected = sections
    .flatMap((section) => section.data)
    .find((option) => option.id === category.value);
  // A category is chosen, but its name isn't loaded (yet).
  const fallbackLabel = category.value ? "1 selected" : "All categories";

  const togglePicker = () => {
    Keyboard.dismiss();
    setIsPickerOpen((isOpen) => !isOpen);
  };

  const submit = () =>
    void handleSubmit(
      ({ categoryId, min, max }) => {
        setFilters({
          categoryId: categoryId || undefined,
          minPrice: toPaise(min),
          maxPrice: toPaise(max),
        });
        onDone();
      },
      // A wrong price: close the category list, or it would hide the error.
      () => setIsPickerOpen(false),
    )();

  const clear = () => {
    setFilters({});
    onDone();
  };

  return (
    // Three parts: the select box, a middle part that takes all the space
    // left (flex-1), and the buttons. So the buttons always sit at the bottom.
    <View className="flex-1">
      <View className="p-4">
        <CategorySelect
          label={selected?.label ?? fallbackLabel}
          isOpen={isPickerOpen}
          onPress={togglePicker}
        />
      </View>

      {isPickerOpen ? (
        <View className="flex-1 border-t border-border">
          <CategoryPicker
            sections={sections}
            isPending={categories.isPending}
            isError={categories.isLoadingError}
            onRetry={() => void categories.refetch()}
            value={category.value}
            onChange={(categoryId) => {
              category.onChange(categoryId);
              setIsPickerOpen(false);
            }}
          />
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-4 pb-4"
          // A tap next to the inputs closes the keyboard.
          keyboardShouldPersistTaps="handled"
        >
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
        </ScrollView>
      )}

      <View className="flex-row gap-3 border-t border-border p-4">
        <Button variant="outline" className="flex-1" onPress={clear}>
          <Text>Clear</Text>
        </Button>
        <Button className="flex-1" onPress={submit}>
          <Text>Apply</Text>
        </Button>
      </View>
    </View>
  );
}
