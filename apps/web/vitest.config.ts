import { defineConfig, mergeConfig } from "vitest/config";

import viteConfig from "./vite.config.ts";

// Reuse vite.config.ts (plugins, "@/" alias) and add only the test settings,
// so tests resolve imports exactly like the real app does.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      // A fake browser in Node: window, location, XMLHttpRequest (axios uses it).
      environment: "jsdom",
      include: ["src/**/*.test.{ts,tsx}"],
      setupFiles: ["src/testing/setup.ts"],
    },
  }),
);
