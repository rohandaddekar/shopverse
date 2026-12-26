// Fake expo-secure-store for tests: the real one talks to the Android
// Keystore, which doesn't exist in Node. Jest uses this file automatically
// for every `import ... from "expo-secure-store"` (a __mocks__ folder next to
// node_modules).
const store = new Map<string, string>();

export function getItemAsync(key: string): Promise<string | null> {
  return Promise.resolve(store.get(key) ?? null);
}

export function setItemAsync(key: string, value: string): Promise<void> {
  store.set(key, value);
  return Promise.resolve();
}

export function deleteItemAsync(key: string): Promise<void> {
  store.delete(key);
  return Promise.resolve();
}
