import { View } from "react-native";

import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

import { THEMES, useThemeStore, type Theme } from "../store/theme-store";

const LABELS: Record<Theme, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

// Three buttons side by side (a "segmented control"); the active one is
// filled. On a phone this is more natural than web's dropdown.
// role/aria-checked: screen readers (TalkBack, VoiceOver) announce
// "radio button, checked" like a web <input type="radio">.
export function ThemePicker() {
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);

  return (
    <View role="radiogroup" aria-label="Theme" className="flex-row gap-2">
      {THEMES.map((value) => {
        const selected = theme === value;
        return (
          <Button
            key={value}
            variant={selected ? "default" : "outline"}
            size="sm"
            className="flex-1"
            role="radio"
            aria-checked={selected}
            onPress={() => setTheme(value)}
          >
            <Text>{LABELS[value]}</Text>
          </Button>
        );
      })}
    </View>
  );
}
