import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Native key/value wrapper around @react-native-async-storage/async-storage.
 * Used for non-sensitive persisted state (profiles list, UI prefs, etc.) —
 * credential material goes through lib/secure-store instead. See
 * index.web.ts for the browser counterpart (same interface, localStorage
 * backed) so every store can import this one path regardless of platform.
 */
export const asyncStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(key);
    } catch {
      return null;
    }
  },
  async setItem(key: string, value: string): Promise<void> {
    try {
      await AsyncStorage.setItem(key, value);
    } catch {}
  },
  async removeItem(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key);
    } catch {}
  },
};
