const expoPreset = require("jest-expo/jest-preset");

// Jest = the test runner for mobile (web and the services use Vitest).
// The jest-expo preset compiles React Native code with Babel and replaces the
// native modules with mocks, so the tests run in Node on the laptop: no
// phone, no Metro.

// Env for the tests. Set here because it must exist before the preset's own
// setup runs (the test processes inherit it).
// Never the real gateway: MSW answers every request.
process.env.EXPO_PUBLIC_API_URL = "http://gateway.test/api";
// Expo replaces fetch with its native version, which is an empty stub in
// Node. Keep Node's fetch: axios uses it here and MSW can intercept it.
process.env.EXPO_PUBLIC_USE_RN_FETCH = "1";

// Jest doesn't compile node_modules, but these packages ship code Node can't
// load with require() (ES modules or JSX), so Babel must compile them too.
// The preset already has such a list (react-native, expo, ...): add ours.
const COMPILE_TOO = [
  "@rn-primitives",
  "msw",
  "@msw",
  "@mswjs",
  "@open-draft",
  "rettime",
  "until-async",
  "cookie",
  "tough-cookie",
];

/** @type {import("jest").Config} */
module.exports = {
  preset: "jest-expo",
  // Default is 5 s. The first test of a file also loads React Native, which
  // takes longer on a busy laptop or with an empty cache.
  testTimeout: 15_000,
  testMatch: ["<rootDir>/src/**/*.test.{ts,tsx}"],
  setupFilesAfterEnv: ["<rootDir>/src/testing/setup.ts"],
  moduleNameMapper: {
    // Same "@/" alias as tsconfig.json.
    "^@/(.*)$": "<rootDir>/src/$1",
    // Icons: use the package's ready-made CommonJS build. Jest would pick the
    // ES module build and compile ~2,500 icon files (2 minutes per run).
    "^lucide-react-native$": require.resolve("lucide-react-native"),
  },
  // The preset compiles .js/.ts files; rettime (used by msw) ships .mjs.
  transform: {
    ...expoPreset.transform,
    "\\.mjs$": expoPreset.transform["\\.[jt]sx?$"],
  },
  transformIgnorePatterns: expoPreset.transformIgnorePatterns.map((pattern) =>
    pattern.replace("(.pnpm|", `(.pnpm|${COMPILE_TOO.join("|")}|`),
  ),
};
