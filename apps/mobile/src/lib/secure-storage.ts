import { MobileAuthSessionSchema } from "@shopverse/shared-types";
import * as SecureStore from "expo-secure-store";
import type { z } from "zod";

// The ONE place that stores the login tokens on the phone. SecureStore
// encrypts them with a key held by the OS (Android Keystore / iOS Keychain).
// AsyncStorage (used for the theme) is a plain unencrypted file: never put
// tokens there.

// Same shape as the API response, minus the user.
const AuthTokensSchema = MobileAuthSessionSchema.pick({
  accessToken: true,
  refreshToken: true,
});
export type AuthTokens = z.infer<typeof AuthTokensSchema>;

// Both tokens live under ONE key, so they are always written and deleted
// together (never a new access token next to an old refresh token).
// SecureStore keys may only contain letters, digits, ".", "-" and "_".
const TOKENS_KEY = "shopverse.auth-tokens";

// In-memory copy, so we don't decrypt from disk on every request.
// undefined = not read yet, null = logged out.
let cachedTokens: AuthTokens | null | undefined;

async function readTokens(): Promise<AuthTokens | null> {
  try {
    const stored = await SecureStore.getItemAsync(TOKENS_KEY);
    if (stored === null) return null;
    return AuthTokensSchema.parse(JSON.parse(stored));
  } catch {
    // Can't decrypt (the OS key is gone, e.g. after a backup restore) or an
    // old/broken format: act as logged out instead of crashing the app.
    return null;
  }
}

export async function getTokens(): Promise<AuthTokens | null> {
  if (cachedTokens === undefined) {
    const stored = await readTokens();
    // A login may have saved new tokens while we were reading: keep those.
    if (cachedTokens === undefined) cachedTokens = stored;
  }
  return cachedTokens;
}

export async function saveTokens(tokens: AuthTokens): Promise<void> {
  cachedTokens = tokens;
  await SecureStore.setItemAsync(TOKENS_KEY, JSON.stringify(tokens));
}

export async function clearTokens(): Promise<void> {
  cachedTokens = null;
  await SecureStore.deleteItemAsync(TOKENS_KEY);
}
