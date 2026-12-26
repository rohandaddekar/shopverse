// Runs before every test file (setupFiles in vitest.config.ts).

// Adds DOM matchers: toBeInTheDocument, toHaveAccessibleDescription, ...
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll } from "vitest";

import { server } from "./server";

// "error": a request no test prepared an answer for fails loudly.
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => {
  cleanup(); // unmount, so the next test starts with an empty page
  server.resetHandlers();
});
afterAll(() => server.close());
