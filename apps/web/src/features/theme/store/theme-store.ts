import { create } from "zustand";
import { persist } from "zustand/middleware";

export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];

// localStorage key. index.html reads the same key before React starts
// (no light flash on reload), so keep both in sync.
export const THEME_STORAGE_KEY = "shopverse-theme";

type ThemeState = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
};

// Client-only UI state (no server knows about it) → Zustand, not TanStack
// Query. `persist` saves { state: { theme }, version } in localStorage and
// loads it back on startup.
export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      theme: "system",
      setTheme: (theme) => set({ theme }),
    }),
    { name: THEME_STORAGE_KEY },
  ),
);
