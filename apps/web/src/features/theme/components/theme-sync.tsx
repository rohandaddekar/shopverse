import { useEffect } from "react";

import { useThemeStore } from "../store/theme-store";

const DARK_QUERY = "(prefers-color-scheme: dark)";

// Puts the chosen theme on <html>: the "dark" class switches our token
// variables (theme.css `.dark`) and shadcn's `dark:` classes; `color-scheme`
// makes the browser's own UI (scrollbars, form controls) match.
// "system" follows the OS setting, also when it changes while the tab is open.
// Renders nothing; mounted once in AppProviders.
export function ThemeSync() {
  const theme = useThemeStore((state) => state.theme);

  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);

    const apply = () => {
      const isDark = theme === "dark" || (theme === "system" && media.matches);
      document.documentElement.classList.toggle("dark", isDark);
      document.documentElement.style.colorScheme = isDark ? "dark" : "light";
    };

    apply();
    if (theme !== "system") return;

    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  return null;
}
