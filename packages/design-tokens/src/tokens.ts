// The ONE place where ShopVerse colors live. Web and mobile both read them.
//
// Names = CSS variable names = Tailwind / NativeWind class names:
//   "muted-foreground" → --muted-foreground → text-muted-foreground
//
// Values: hex or rgba only. React Native can't parse oklch().
// After an edit: `pnpm build:shared` regenerates dist/theme.css.

export const lightColors = {
  background: "#ffffff",
  foreground: "#0a0a0a",
  card: "#ffffff",
  "card-foreground": "#0a0a0a",
  popover: "#ffffff",
  "popover-foreground": "#0a0a0a",
  primary: "#171717",
  "primary-foreground": "#fafafa",
  secondary: "#f5f5f5",
  "secondary-foreground": "#171717",
  muted: "#f5f5f5",
  "muted-foreground": "#737373",
  accent: "#f5f5f5",
  "accent-foreground": "#171717",
  destructive: "#e7000b",
  border: "#e5e5e5",
  input: "#e5e5e5",
  ring: "#a1a1a1",
  "chart-1": "#d4d4d4",
  "chart-2": "#737373",
  "chart-3": "#525252",
  "chart-4": "#404040",
  "chart-5": "#262626",
  sidebar: "#fafafa",
  "sidebar-foreground": "#0a0a0a",
  "sidebar-primary": "#171717",
  "sidebar-primary-foreground": "#fafafa",
  "sidebar-accent": "#f5f5f5",
  "sidebar-accent-foreground": "#171717",
  "sidebar-border": "#e5e5e5",
  "sidebar-ring": "#a1a1a1",
} as const;

export type ColorName = keyof typeof lightColors;

// `satisfies`: dark must have exactly the same names as light
// (a missing or extra name is a type error).
export const darkColors = {
  background: "#0a0a0a",
  foreground: "#fafafa",
  card: "#171717",
  "card-foreground": "#fafafa",
  popover: "#171717",
  "popover-foreground": "#fafafa",
  primary: "#e5e5e5",
  "primary-foreground": "#171717",
  secondary: "#262626",
  "secondary-foreground": "#fafafa",
  muted: "#262626",
  "muted-foreground": "#a1a1a1",
  accent: "#262626",
  "accent-foreground": "#fafafa",
  destructive: "#ff6467",
  border: "rgba(255, 255, 255, 0.1)",
  input: "rgba(255, 255, 255, 0.15)",
  ring: "#737373",
  "chart-1": "#d4d4d4",
  "chart-2": "#737373",
  "chart-3": "#525252",
  "chart-4": "#404040",
  "chart-5": "#262626",
  sidebar: "#171717",
  "sidebar-foreground": "#fafafa",
  "sidebar-primary": "#1447e6",
  "sidebar-primary-foreground": "#fafafa",
  "sidebar-accent": "#262626",
  "sidebar-accent-foreground": "#fafafa",
  "sidebar-border": "rgba(255, 255, 255, 0.1)",
  "sidebar-ring": "#737373",
} as const satisfies Record<ColorName, string>;

export const colors = { light: lightColors, dark: darkColors } as const;

export type ColorScheme = keyof typeof colors;

/** Base corner radius. Web derives sm/md/lg/xl from it (index.css @theme). */
export const radius = "0.625rem";
