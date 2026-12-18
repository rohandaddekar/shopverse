import { z } from "zod";

// Build-time config of the app, validated once at startup (same idea as the
// services' config/env.ts): a missing or wrong value fails immediately with
// a clear message instead of a confusing network error later.
//
// EXPO_PUBLIC_* variables come from apps/mobile/.env. Metro REPLACES each
// `process.env.EXPO_PUBLIC_X` in the code with its value while bundling (like
// Vite's import.meta.env.VITE_X), so:
// - they end up in the app bundle → never put secrets in them;
// - write every variable out in full: `process.env[name]` or passing
//   `process.env` around does NOT get replaced;
// - after changing .env, restart Metro.
const EnvSchema = z.object({
  EXPO_PUBLIC_API_URL: z.url(),
});

const result = EnvSchema.safeParse({
  EXPO_PUBLIC_API_URL: process.env.EXPO_PUBLIC_API_URL,
});

if (!result.success) {
  throw new Error(
    `Invalid environment in apps/mobile/.env:\n${z.prettifyError(result.error)}`,
  );
}

export const env = result.data;
