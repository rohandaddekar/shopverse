import "../global.css";

import { QueryClientProvider } from "@tanstack/react-query";
import { Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

import { FILTERS_SHEET_HEIGHT } from "@/config/layout";
import { handleSessionExpired, useMe } from "@/features/auth";
import { useThemeHydrated } from "@/features/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { setSessionExpiredHandler } from "@/lib/api-client";
import { navigationThemes } from "@/lib/navigation-theme";
import { queryClient } from "@/lib/query-client";

// Keep the native splash screen visible until we say so (module level = runs
// once at startup, before the first render). Hidden below once the saved
// theme is loaded, so the app never flashes in the wrong theme.
void SplashScreen.preventAutoHideAsync();

// Wire the api-client's "session expired" signal to the auth feature (web
// does this in app/providers.tsx). Module level = once, before any request.
setSessionExpiredHandler(() => handleSessionExpired(queryClient));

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
        <RootNavigator />
        {/* "auto": dark icons on a light app, light icons on a dark app. */}
        <StatusBar style="auto" />
      </ThemeProvider>
    </QueryClientProvider>
  );
}

// Separate component: useMe needs the QueryClientProvider ABOVE it, and
// RootLayout is the one that renders that provider.
function RootNavigator() {
  const me = useMe();

  // Still loading (undefined) counts as a guest: a real guest who opens a
  // link to /login must not be sent away while we find out.
  const isGuest = !me.data;

  return (
    <Stack>
      {/* The tab bar is one screen of the stack; it has its own header. */}
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="products/[id]" options={{ title: "Product" }} />
      {/* formSheet = the phone's own bottom sheet (height: config/layout.ts).
          Android can't show a header inside it, so the route draws a title. */}
      <Stack.Screen
        name="filters"
        options={{
          presentation: "formSheet",
          sheetAllowedDetents: [FILTERS_SHEET_HEIGHT],
          sheetCornerRadius: 16,
          sheetGrabberVisible: true, // iOS only
          headerShown: false,
        }}
      />
      {/* Guest-only screens (web: GuestRoute). When login/register puts a
          user in the `me` cache, the guard turns false: the open form is
          removed from the stack and the screen below it shows again. This is
          the ONLY place that navigates after login. */}
      <Stack.Protected guard={isGuest}>
        <Stack.Screen name="login" options={{ title: "Log in" }} />
        <Stack.Screen name="register" options={{ title: "Create account" }} />
      </Stack.Protected>
    </Stack>
  );
}
