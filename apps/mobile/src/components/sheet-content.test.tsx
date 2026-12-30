import { act, render, screen } from "@testing-library/react-native";
import { Keyboard, type KeyboardEvent, Platform, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { SheetContent } from "./sheet-content";

// A phone 1000 high: status bar 40, navigation bar 20.
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 400, height: 1000, scale: 1, fontScale: 1 }),
}));
const metrics = {
  frame: { x: 0, y: 0, width: 400, height: 1000 },
  insets: { top: 40, right: 0, bottom: 20, left: 0 },
};

// Jest has no real keyboard: keep the listeners and call them ourselves.
const listeners: Record<string, (event: KeyboardEvent) => void> = {};

beforeEach(() => {
  jest.spyOn(Keyboard, "addListener").mockImplementation((name, listener) => {
    listeners[name] = listener;
    return { remove: jest.fn() };
  });
});
afterEach(() => jest.restoreAllMocks());

const openKeyboard = (height: number) =>
  act(() =>
    listeners.keyboardDidShow?.({
      endCoordinates: { height },
    } as KeyboardEvent),
  );
const closeKeyboard = () =>
  act(() => listeners.keyboardDidHide?.({} as KeyboardEvent));

async function renderSheet(os: "android" | "ios") {
  jest.replaceProperty(Platform, "OS", os);
  await render(
    <SafeAreaProvider initialMetrics={metrics}>
      <SheetContent sheetHeight={0.9}>
        <Text>Apply</Text>
      </SheetContent>
    </SafeAreaProvider>,
  );
}
const content = () => screen.getByText("Apply").parent;

describe("SheetContent", () => {
  it("makes room for the keyboard on Android, minus how far the sheet moves up", async () => {
    await renderSheet("android");
    expect(content()).toHaveStyle({ paddingBottom: 20 }); // navigation bar

    await openKeyboard(300);
    // The sheet moves up into the free 10% of 1000 - 40 = 96.
    expect(content()).toHaveStyle({ paddingBottom: 20 + 300 + 20 - 96 });

    await closeKeyboard();
    expect(content()).toHaveStyle({ paddingBottom: 20 });
  });

  it("makes room for the whole keyboard on iOS", async () => {
    await renderSheet("ios");

    await openKeyboard(300);

    expect(content()).toHaveStyle({ paddingBottom: 300 });
  });
});
