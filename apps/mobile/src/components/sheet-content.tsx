import { type ReactNode, useEffect, useState } from "react";
import { Keyboard, Platform, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type SheetContentProps = {
  sheetHeight: number; // the sheet's sheetAllowedDetents value, e.g. 0.9
  children: ReactNode;
};

// Wrapper for everything inside a bottom sheet. The empty space at its bottom
// keeps buttons above the navigation bar, and above the keyboard while that
// is open. (KeyboardAvoidingView doesn't know that Android moves the sheet.)
export function SheetContent({ sheetHeight, children }: SheetContentProps) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const keyboardHeight = useKeyboardHeight();

  let paddingBottom = insets.bottom;

  if (keyboardHeight > 0) {
    if (Platform.OS === "android") {
      // Android counts the keyboard from above the navigation bar, and moves
      // the sheet up into the free space above it (10% for a 90% sheet). What
      // the keyboard still covers after that is the space we have to add.
      const freeSpace = Math.round(
        (window.height - insets.top) * (1 - sheetHeight),
      );
      paddingBottom += Math.max(0, keyboardHeight + insets.bottom - freeSpace);
    } else {
      // iOS: the keyboard's height already includes the bottom inset.
      paddingBottom = Math.max(insets.bottom, keyboardHeight);
    }
  }

  return (
    <View className="flex-1 bg-background" style={{ paddingBottom }}>
      {children}
    </View>
  );
}

// 0 = closed. The browser has no event like this; native tells us exactly.
function useKeyboardHeight() {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (event) =>
      setHeight(event.endCoordinates.height),
    );
    const hide = Keyboard.addListener("keyboardDidHide", () => setHeight(0));

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return height;
}
