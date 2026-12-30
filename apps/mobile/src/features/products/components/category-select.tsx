import { colors } from "@shopverse/design-tokens";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/text";
import { useColorScheme } from "@/hooks/use-color-scheme";

type CategorySelectProps = {
  label: string; // what is selected now, e.g. "Women › Shoes"
  isOpen: boolean;
  onPress: () => void;
};

// The closed part of a select box: it looks like an input and shows the
// current choice. The options are in CategoryPicker; the form shows them
// below this box while it is open.
export function CategorySelect({
  label,
  isOpen,
  onPress,
}: CategorySelectProps) {
  const iconColor = colors[useColorScheme()]["muted-foreground"];
  const Icon = isOpen ? ChevronUp : ChevronDown;

  return (
    <View className="gap-2">
      <Text variant="small">Category</Text>
      <Pressable
        role="button"
        aria-label={`Category: ${label}`}
        aria-expanded={isOpen}
        onPress={onPress}
        className="border-input bg-background active:bg-accent dark:bg-input/30 h-11 flex-row items-center justify-between gap-2 rounded-md border px-3"
      >
        <Text numberOfLines={1} className="shrink">
          {label}
        </Text>
        <Icon size={20} color={iconColor} />
      </Pressable>
    </View>
  );
}
