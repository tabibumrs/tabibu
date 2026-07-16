/**
 * Web counterpart of lib/secure-store/index.ts. Web never stores a token
 * (session-store.web.ts relies on the backend's HttpOnly cookie instead — see
 * its file comment), so there is nothing sensitive to protect here. This
 * exists purely so call sites never need a Platform.OS branch: a plain
 * guarded localStorage wrapper, matching the pattern already used by
 * ui-store.web.ts / session-store.web.ts.
 */
export const secureStore = {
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
