import { useHeaderHeight } from "expo-router/react-navigation";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, ScrollView } from "react-native";

// Screen wrapper for forms. On a phone the on-screen keyboard covers the
// bottom half of the app; a browser scrolls the input into view for you,
// a native app has to make room itself.
export function FormScreen({ children }: { children: ReactNode }) {
  const headerHeight = useHeaderHeight();

  return (
    // Adds bottom padding as tall as the part the keyboard covers.
    // It measures from below the header, so it needs the header's height.
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
      style={{ flex: 1 }}
    >
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 24 }}
        // Default ("never"): the first tap outside an input only closes the
        // keyboard, so "Log in" would need TWO taps.
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
