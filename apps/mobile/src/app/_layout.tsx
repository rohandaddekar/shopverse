import "../global.css";

import { QueryClientProvider } from "@tanstack/react-query";
import { Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

import { useThemeHydrated } from "@/features/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { navigationThemes } from "@/lib/navigation-theme";
import { queryClient } from "@/lib/query-client";

// Keep the native splash screen visible until we say so (module level = runs
// once at startup, before the first render). Hidden below once the saved
// theme is loaded, so the app never flashes in the wrong theme.
void SplashScreen.preventAutoHideAsync();

// Root layout: the first component Expo Router renders (like web's
// app.tsx + RootLayout). A Stack = screens on top of each other; opening a
// screen pushes it, back (button, gesture, Android back key) pops it.
export default function RootLayout() {
  const colorScheme = useColorScheme();
  const themeHydrated = useThemeHydrated();

  useEffect(() => {
    if (themeHydrated) SplashScreen.hide();
  }, [themeHydrated]);

  // Still behind the splash screen: render nothing yet.
  if (!themeHydrated) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={navigationThemes[colorScheme]}>
        <Stack>
          {/* The tab bar is one screen of the stack; it has its own header. */}
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="products/[id]" options={{ title: "Product" }} />
          <Stack.Screen name="login" options={{ title: "Log in" }} />
          <Stack.Screen name="register" options={{ title: "Create account" }} />
        </Stack>
        {/* "auto": dark icons on a light app, light icons on a dark app. */}
        <StatusBar style="auto" />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
