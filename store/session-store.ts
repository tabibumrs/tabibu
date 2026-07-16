import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAbilityStore } from "@/store/ability-store";
import { useUIStore } from "@/store/ui-store";
import {
  createAbility,
  rulesFromPrivileges,
  MODULE_SUBJECT,
} from "@/lib/ability";
import { MODULE_IDS } from "@/lib/modules";
import { getSessionClient } from "@/lib/api/session-client";
import { HttpClient, SDKError } from "@/lib/api/http-client";
import { login, getAccount } from "@/lib/api/auth";
import { toast } from "@/components/ui/toast";
import { secureStore } from "@/lib/secure-store";
import {
  profileId as makeProfileId,
  normalizeBackendUrl,
  installLabelFromUrl,
} from "@/lib/auth/profile";
import type { Profile } from "@/types/admin";

/**
 * Module-level 401 handler — defined as a regular function (hoisted) so it can
 * be referenced both inside the store creator and inside the persist options
 * (onRehydrateStorage), which are evaluated before useSessionStore is assigned.
 * By the time this function is actually called (from an axios interceptor), the
 * store is fully initialised.
 */
function handleUnauthorized(): void {
  const state = useSessionStore.getState();
  if (!state.isAuthenticated) return;
  void state.signOut();
  toast.error("Session expired. Please sign in again.");
}

/**
 * SSR-safe storage. On web, Expo Router runs a Node render pass where `window`
 * (and therefore localStorage, which AsyncStorage uses on web) does not exist —
 * touching it throws `ReferenceError: window is not defined`. Wrapping every
 * access in try/catch turns that into a harmless no-op during SSR while keeping
 * real persistence on native (AsyncStorage) and in the browser (localStorage).
 */
const safeStorage = {
  getItem: async (name: string): Promise<string | null> => {
    try {
      return await AsyncStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: async (name: string, value: string): Promise<void> => {
    try {
      await AsyncStorage.setItem(name, value);
    } catch {}
  },
  removeItem: async (name: string): Promise<void> => {
    try {
      await AsyncStorage.removeItem(name);
    } catch {}
  },
};

/**
 * expo-secure-store only accepts keys matching [A-Za-z0-9_\-].
 * The profile id contains URL characters (://.@) that would cause
 * setItemAsync to throw (silently swallowed), so we hash it to a
 * safe base-36 string instead. 32-bit polynomial hash — collision
 * probability with O(1–5) profiles is negligible.
 */
function stableHash(str: string): string {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return (h >>> 0).toString(36);
}

function tokenKey(id: string): string {
  return `tabibu-${stableHash(id)}`;
}

function errorMessage(err: unknown): string {
  if (err instanceof SDKError) return err.message;
  return "Something went wrong. Please try again.";
}

/**
 * Pushes a profile's CASL rules into ability-store, then loads that profile's
 * own saved rail/UI prefs (store/ui-store.ts `loadForProfile`) — each saved
 * profile keeps its own starred modules, rail position, etc., since two
 * profiles can be entirely different accounts at different hospitals. A
 * profile signing in for the first time has its rail seeded from "which
 * modules can this user view," derived straight from the backend's
 * privileges. No department concept: see lib/auth/profile.ts for why.
 */
async function applyProfile(profile: Profile) {
  const rules = rulesFromPrivileges(profile.privileges, profile.isSuperAdmin);
  useAbilityStore.getState().setRules(rules);
  const ability = createAbility(rules);
  const visible = MODULE_IDS.filter((m) =>
    ability.can("view", MODULE_SUBJECT[m]),
  );
  await useUIStore.getState().loadForProfile(profile.id, visible);
}

export type AddProfileResult =
  | { ok: true; profileId: string }
  | { ok: false; error: string };
export type SwitchProfileResult =
  | { ok: true }
  | { ok: false; error: string; requiresReauth?: boolean };

interface SessionState {
  // ── Persisted session ───────────────────────────────────────────────────────
  profiles: Profile[];
  activeProfileId: string | null;
  /** Native only, never persisted — the active profile's bearer token. */
  activeToken: string | null;
  isAuthenticated: boolean;
  /** True once the persisted session has been read from storage. */
  hasHydrated: boolean;

  // ── Auth-flow form state (NOT persisted — transient pre-auth UI state) ──────
  // Previously lived in a separate auth-flow-store.ts; merged here to avoid
  // a second store import for something that is intrinsically auth-session state.
  authBackendUrl: string | null;
  authInstallLabel: string | null;
  authUsername: string;
  setAuthBackendUrl: (url: string) => void;
  setAuthUsername: (username: string) => void;
  prefillFromProfile: (profile: Profile) => void;
  resetAuthFlow: () => void;

  // ── Actions ─────────────────────────────────────────────────────────────────
  addProfile: (
    backendUrl: string,
    username: string,
    password: string,
  ) => Promise<AddProfileResult>;
  switchProfile: (profileId: string) => Promise<SwitchProfileResult>;
  removeProfile: (profileId: string) => Promise<void>;
  signOut: () => Promise<void>;
  setHasHydrated: (value: boolean) => void;
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => {
      const getAuthToken = () => get().activeToken;

      const clientFor = (url: string) =>
        getSessionClient(url, { getAuthToken, onUnauthorized: handleUnauthorized });

      return {
        profiles: [],
        activeProfileId: null,
        activeToken: null,
        isAuthenticated: false,
        hasHydrated: false,

        // Auth-flow form state — never persisted (excluded from partialize)
        authBackendUrl: null,
        authInstallLabel: null,
        authUsername: "",
        setAuthBackendUrl: (url) =>
          set({
            authBackendUrl: url,
            authInstallLabel: installLabelFromUrl(url),
          }),
        setAuthUsername: (username) => set({ authUsername: username }),
        prefillFromProfile: (profile) =>
          set({
            authBackendUrl: profile.backendUrl,
            authInstallLabel: profile.installLabel,
            authUsername: profile.user.username,
          }),
        resetAuthFlow: () =>
          set({
            authBackendUrl: null,
            authInstallLabel: null,
            authUsername: "",
          }),

        addProfile: async (backendUrl, username, password) => {
          const url = normalizeBackendUrl(backendUrl);
          if (!url) return { ok: false, error: "Enter a valid server URL." };
          if (!username.trim())
            return { ok: false, error: "Enter your username." };

          const id = makeProfileId(url, username);
          try {
            const res = await login(clientFor(url), username.trim(), password);
            const profile: Profile = {
              id,
              backendUrl: url,
              installLabel: installLabelFromUrl(url),
              person: res.person,
              user: res.user,
              isSuperAdmin: res.is_super_admin,
              privileges: res.privileges,
              lastAuthenticatedAt: Date.now(),
            };
            await secureStore.setItem(tokenKey(id), res.token);
            set((s) => ({
              profiles: [...s.profiles.filter((p) => p.id !== id), profile],
              activeProfileId: id,
              activeToken: res.token,
              isAuthenticated: true,
            }));
            await applyProfile(profile);
            return { ok: true, profileId: id };
          } catch (err) {
            return { ok: false, error: errorMessage(err) };
          }
        },

        // Instant — no network call. The token was already persisted by an
        // earlier addProfile, so restoring it is purely local.
        switchProfile: async (id) => {
          const profile = get().profiles.find((p) => p.id === id);
          if (!profile) return { ok: false, error: "Profile not found." };

          const token = await secureStore.getItem(tokenKey(id));
          if (!token) {
            return {
              ok: false,
              error: "Sign in again to restore this profile.",
              requiresReauth: true,
            };
          }

          set({
            activeProfileId: id,
            activeToken: token,
            isAuthenticated: true,
          });
          await applyProfile(profile);
          return { ok: true };
        },

        removeProfile: async (id) => {
          await secureStore.removeItem(tokenKey(id));
          useUIStore.getState().forgetProfile(id);
          set((s) => {
            const wasActive = s.activeProfileId === id;
            return {
              profiles: s.profiles.filter((p) => p.id !== id),
              activeProfileId: wasActive ? null : s.activeProfileId,
              activeToken: wasActive ? null : s.activeToken,
              isAuthenticated: wasActive ? false : s.isAuthenticated,
            };
          });
        },

        signOut: async () => {
          const { activeProfileId } = get();
          if (activeProfileId) {
            await secureStore.removeItem(tokenKey(activeProfileId));
          }
          useAbilityStore.getState().clearRules();
          useUIStore.getState().clearActiveProfile();
          set({
            activeProfileId: null,
            activeToken: null,
            isAuthenticated: false,
          });
        },
        setHasHydrated: (value) => set({ hasHydrated: value }),
      };
    },
    {
      name: "tabibu-session",
      storage: createJSONStorage(() => safeStorage),
      // Tokens never enter persisted state — only secureStore holds them.
      partialize: (state) => ({
        profiles: state.profiles,
        activeProfileId: state.activeProfileId,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        void (async () => {
          // `finally` guarantees hasHydrated always flips, even if anything
          // above throws (a secureStore read failure, a bad applyProfile
          // call, etc.) — without it, an exception here permanently hangs
          // the app on the hydration-gated splash/loading screen, since
          // nothing else ever sets hasHydrated to true.
          try {
            if (state?.activeProfileId) {
              const profile = state.profiles.find(
                (p) => p.id === state.activeProfileId,
              );
              const token = await secureStore.getItem(
                tokenKey(state.activeProfileId),
              );
              if (profile && token) {
                // Prime the auth client cache with the 401 handler before any
                // component renders — existing users never trigger addProfile on
                // resume, so without this the cached client has no onUnauthorized.
                getSessionClient(profile.backendUrl, {
                  getAuthToken: () => useSessionStore.getState().activeToken,
                  onUnauthorized: handleUnauthorized,
                });

                // Validate the token + refresh user/person/privileges from the server.
                // Boot client is separate (not cached) so boot 401s are silent.
                const bootClient = new HttpClient({
                  baseUrl: profile.backendUrl,
                  getAuthToken: () => token,
                });
                let freshProfile = profile;
                try {
                  const account = await getAccount(bootClient, profile.user.id);
                  freshProfile = {
                    ...profile,
                    user: account.user,
                    person: account.person,
                    isSuperAdmin: account.is_super_admin,
                    privileges: account.privileges,
                  };
                  useSessionStore.setState((s) => ({
                    profiles: s.profiles.map((p) =>
                      p.id === freshProfile.id ? freshProfile : p,
                    ),
                  }));
                } catch (err) {
                  if (err instanceof SDKError && err.statusCode === 401) {
                    // Token expired or revoked — clear it so switchProfile can't
                    // auto-login from the profile picker, then redirect silently.
                    await secureStore.removeItem(tokenKey(state.activeProfileId!));
                    useSessionStore.setState({
                      activeProfileId: null,
                      isAuthenticated: false,
                    });
                    return;
                  }
                  // Network unreachable — proceed with cached profile.
                }
                useSessionStore.setState({ activeToken: token });
                await applyProfile(freshProfile);
              } else {
                // Token missing/cleared since last launch — fall back to the picker.
                useSessionStore.setState({
                  activeProfileId: null,
                  isAuthenticated: false,
                });
              }
            }
          } catch {
            // Restoring the saved session failed — fall back to the picker
            // rather than hanging forever; the user can sign in again.
            useSessionStore.setState({
              activeProfileId: null,
              isAuthenticated: false,
            });
          } finally {
            useSessionStore.getState().setHasHydrated(true);
          }
        })();
      },
    },
  ),
);
