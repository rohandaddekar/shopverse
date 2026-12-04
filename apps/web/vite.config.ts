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
  server: {
    // Dev only: the browser calls localhost:5173/api/..., Vite forwards it
    // to the gateway. Same origin for the browser → cookies just work, no CORS.
    proxy: {
      "/api": "http://localhost:8080",
    },
  },
});
