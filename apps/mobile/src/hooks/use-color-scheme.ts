import type { ColorScheme } from "@shopverse/design-tokens";
import { useColorScheme as useRNColorScheme } from "react-native";

// The phone's light/dark setting (web: prefers-color-scheme), always
// "light" or "dark". Re-renders the component when the user switches it.
// Needed only where a className can't be used: navigator props, theme objects.
export function useColorScheme(): ColorScheme {
  return useRNColorScheme() === "dark" ? "dark" : "light";
}
