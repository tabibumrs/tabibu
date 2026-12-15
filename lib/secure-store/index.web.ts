/**
 * Web counterpart of lib/secure-store/index.ts. Tokens are sent as
 * Authorization: Bearer on every request (docs/architecture.md, Auth — not cookies), and
 * are deliberately kept in sessionStorage rather than localStorage: scoped
 * to the tab, so a closed or idle tab requires re-login while an active
 * refresh (e.g. a nurse reloading a slow page) keeps the session alive.
 * Non-sensitive persisted state (profile metadata, UI prefs) goes through
 * lib/async-storage instead, which is localStorage-backed on web.
 */
export const secureStore = {
  async getItem(key: string): Promise<string | null> {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  async setItem(key: string, value: string): Promise<void> {
    try {
      sessionStorage.setItem(key, value);
    } catch {}
  },
  async removeItem(key: string): Promise<void> {
    try {
      sessionStorage.removeItem(key);
    } catch {}
  },
};
