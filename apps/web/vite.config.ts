import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // Read "paths" from tsconfig, so "@/..." imports resolve at runtime
    // (TypeScript only type-checks the alias; Vite is what bundles).
    tsconfigPaths: true,
  },
});
