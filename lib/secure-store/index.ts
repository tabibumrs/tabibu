import * as SecureStore from "expo-secure-store";

/**
 * Native key/value wrapper around expo-secure-store (Keychain/Keystore backed).
 * Used only for credential material (per-profile auth tokens) — non-sensitive
 * profile metadata stays in the regular AsyncStorage-backed zustand persist.
 * See store/session-store.ts.
 */
export const secureStore = {
  async getItem(key: string): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  async setItem(key: string, value: string): Promise<void> {
    try {
      await SecureStore.setItemAsync(key, value);
    } catch {}
  },
  async removeItem(key: string): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {}
  },
};
