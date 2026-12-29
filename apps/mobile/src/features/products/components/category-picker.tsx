import { colors } from "@shopverse/design-tokens";
import { Check } from "lucide-react-native";
import { ActivityIndicator, Pressable, SectionList, View } from "react-native";

import { ErrorState } from "@/components/error-state";
import { Text } from "@/components/ui/text";
import { useColorScheme } from "@/hooks/use-color-scheme";

import type { CategorySection } from "../utils/category-sections";

type CategoryPickerProps = {
  sections: CategorySection[];
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  value: string; // "" = all categories
  onChange: (categoryId: string) => void;
};

// Web's <select> with <optgroup>. Native has no <select>, so we show the
// options ourselves. SectionList = FlatList with section titles: about 500
// rows, but only the ones near the screen are rendered.
export function CategoryPicker({
  sections,
  isPending,
  isError,
  onRetry,
  value,
  onChange,
}: CategoryPickerProps) {
  const primary = colors[useColorScheme()].primary;

  if (isPending) {
    return (
      <ActivityIndicator
        className="py-6"
        color={primary}
        aria-label="Loading categories"
      />
    );
  }
  if (isError) {
    return <ErrorState message="Couldn't load categories." onRetry={onRetry} />;
  }

  const renderRow = (id: string, label: string) => (
    <Pressable
      role="radio"
      aria-checked={value === id}
      aria-label={label}
      onPress={() => onChange(id)}
      className="min-h-12 flex-row items-center justify-between gap-3 px-4 py-2 active:bg-accent"
    >
      <Text className="shrink">{label}</Text>
      {value === id && <Check size={20} color={primary} />}
    </Pressable>
  );

  return (
    <SectionList
      style={{ flex: 1 }}
      sections={sections}
      // The rows also depend on `value`; without this they'd keep the old tick.
      extraData={value}
      keyExtractor={(option) => option.id}
      ListHeaderComponent={renderRow("", "All categories")}
      renderSectionHeader={({ section }) => (
        <View className="bg-muted px-4 py-2">
          <Text variant="small">{section.title}</Text>
        </View>
      )}
      renderItem={({ item }) => renderRow(item.id, item.label)}
      stickySectionHeadersEnabled
      // Android: lets the list and the bottom sheet share one finger drag:
      // scroll the list first, move the sheet only when the list is at the top.
      nestedScrollEnabled
      // One tap picks a row even while the keyboard is open.
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    />
  );
}
