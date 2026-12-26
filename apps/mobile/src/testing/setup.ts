// Runs before every test file (setupFilesAfterEnv in jest.config.cjs).
// Unlike web, no cleanup() here: React Native Testing Library unmounts after
// each test by itself, because Jest's afterEach is global (Vitest's isn't).
import { clearTokens } from "@/lib/secure-storage";

import { server } from "./server";

// "error": a request no test prepared an answer for fails loudly.
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(async () => {
  server.resetHandlers();
  await clearTokens(); // the next test starts logged out
});
afterAll(() => server.close());
