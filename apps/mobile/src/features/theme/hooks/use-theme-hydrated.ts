import { useSyncExternalStore } from "react";

import { useThemeStore } from "../store/theme-store";

// true once the saved theme has been read from AsyncStorage.
// useSyncExternalStore = React's hook for subscribing to a store outside
// React: `onFinishHydration` is the subscribe function, `hasHydrated` the
// current value.
export function useThemeHydrated(): boolean {
  return useSyncExternalStore(
    useThemeStore.persist.onFinishHydration,
    useThemeStore.persist.hasHydrated,
  );
}
