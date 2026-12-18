import { colors, type ColorScheme } from "@shopverse/design-tokens";
import { DarkTheme, DefaultTheme, type Theme } from "expo-router";

// React Navigation draws the header, tab bar and screen background itself
// (they are not our components, so they take no className). Its theme object
// is how we give it our tokens; every Stack/Tabs below <ThemeProvider> uses it.
function toNavigationTheme(scheme: ColorScheme): Theme {
  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  const c = colors[scheme];

  return {
    ...base, // keeps `dark` and `fonts`
    colors: {
      primary: c.primary, // active tab icon + label, header back button
      background: c.background, // screen background
      card: c.card, // header + tab bar background
      text: c.foreground, // header title, inactive tab label
      border: c.border, // header + tab bar border line
      notification: c.destructive, // tab badges
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: toNavigationTheme("light"),
  dark: toNavigationTheme("dark"),
};
