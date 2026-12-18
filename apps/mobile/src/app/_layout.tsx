import "../global.css";

import { Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { useColorScheme } from "@/hooks/use-color-scheme";
import { navigationThemes } from "@/lib/navigation-theme";

// Root layout: the first component Expo Router renders (like web's
// app.tsx + RootLayout). A Stack = screens on top of each other; opening a
// screen pushes it, back (button, gesture, Android back key) pops it.
// Providers (TanStack Query, ...) will wrap this Stack later.
export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={navigationThemes[colorScheme]}>
      <Stack>
        {/* The tab bar is one screen of the stack; it has its own header. */}
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="products/[id]" options={{ title: "Product" }} />
      </Stack>
      {/* "auto": dark icons on a light app, light icons on a dark app. */}
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
