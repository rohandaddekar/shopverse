import "../global.css";

import { colors } from "@shopverse/design-tokens";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

// Root layout: the first component Expo Router renders (like web's
// app.tsx + RootLayout). A Stack = screens on top of each other; opening a
// screen pushes it, back (button, gesture, Android back key) pops it.
// Providers (TanStack Query, ...) will wrap this Stack later.
export default function RootLayout() {
  return (
    <>
      <Stack
        screenOptions={{
          headerTintColor: colors.light.foreground,
          contentStyle: { backgroundColor: colors.light.background },
        }}
      >
        {/* The tab bar is one screen of the stack; it has its own header. */}
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="products/[id]" options={{ title: "Product" }} />
      </Stack>
      <StatusBar style="auto" />
    </>
  );
}
