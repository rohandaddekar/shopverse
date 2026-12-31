import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Same "@/" alias as tsconfig.json ("@/*" → "./src/*").
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    // Runs ONCE before all test files: starts an in-memory MongoDB.
    globalSetup: ["./tests/global-setup.ts"],
    // Run in EVERY test file, in this order, before the file's own imports.
    setupFiles: ["./tests/setup-env.ts", "./tests/setup-db.ts"],
    include: ["tests/**/*.test.ts"],
    maxWorkers: 10, // one Redis database per worker, see tests/setup-env.ts
    // Integration tests hit a real database: give them more than the
    // defaults (5 s per test, 10 s per hook) so a busy machine doesn't
    // turn into red tests. A real hang still fails, just later.
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
