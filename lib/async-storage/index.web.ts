/**
 * Web counterpart of lib/async-storage/index.ts — same interface, backed by
 * localStorage instead of the native AsyncStorage module, so every store
 * imports "@/lib/async-storage" without a platform branch.
 *
 * SSR-safe: Expo Router's web static-render pass runs this in Node, where
 * `window` (and therefore localStorage) does not exist — touching it throws
 * `ReferenceError: window is not defined`. Every access is wrapped in
 * try/catch so that becomes a harmless no-op during SSR while keeping real
 * persistence in the browser.
 */
export const asyncStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  async setItem(key: string, value: string): Promise<void> {
    try {
      localStorage.setItem(key, value);
    } catch {}
  },
  async removeItem(key: string): Promise<void> {
    try {
      localStorage.removeItem(key);
    } catch {}
  },
};
