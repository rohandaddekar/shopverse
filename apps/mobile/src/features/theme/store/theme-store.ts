import AsyncStorage from "@react-native-async-storage/async-storage";
import { Appearance } from "react-native";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

const THEME_STORAGE_KEY = "shopverse-theme";

// Overrides the phone's light/dark setting for THIS app only ("auto" removes
// the override → follow the system again). Everything that reads the scheme
// follows: NativeWind classes (prefers-color-scheme), useColorScheme(), the
// navigation theme, StatusBar "auto". Web's equivalent: <html class="dark">.
function applyTheme(theme: Theme) {
  Appearance.setColorScheme(theme === "system" ? "auto" : theme);
}

type ThemeState = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
};

// Same store as web, but persisted in AsyncStorage (the phone's localStorage;
// not secret, so not SecureStore). AsyncStorage is ASYNC: on startup the
// saved value arrives a moment after the first render ("hydration"), so the
// root layout keeps the splash screen up until useThemeHydrated() is true.
export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: "system",
      setTheme: (theme) => {
        applyTheme(theme);
        set({ theme });
      },
    }),
    {
      name: THEME_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      // Runs once the saved value is loaded: apply it before the app shows.
      onRehydrateStorage: () => (state) => {
        if (state) applyTheme(state.theme);
      },
    },
  ),
);
