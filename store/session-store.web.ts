import { create } from "zustand";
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
import { login, logout, getAccount } from "@/lib/api/auth";
import {
  profileId as makeProfileId,
  normalizeBackendUrl,
  installLabelFromUrl,
} from "@/lib/auth/profile";
import type { Profile } from "@/types/admin";

/**
 * Web variant of the session store.
 *
 * The native store (session-store.ts) persists tokens via expo-secure-store.
 * On web, tokens are stored in sessionStorage — they survive page refreshes
 * within the same browser tab but are cleared when the tab closes. This is
 * intentional: sessionStorage is scoped to the tab session, so a closed or
 * idle tab requires re-login, while an active refresh (e.g. a nurse reloading
 * a slow page) keeps the user signed in. Tokens are sent as Authorization:
 * Bearer on every request — not via cookies — so CSRF is inherently impossible
 * regardless of where the token is stored.
 *
 * Profile metadata (name, backend URL, privileges) is persisted in localStorage
 * so the login form can be prefilled after a session ends.
 */
const STORAGE_KEY = "tabibu-session";
const SESSION_TOKEN_KEY = "tabibu-active-token";

type Persisted = { profiles: Profile[]; activeProfileId: string | null };

function load(): Persisted {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { profiles: [], activeProfileId: null };
    const parsed = JSON.parse(raw) as Partial<Persisted>;
    return {
      profiles: parsed.profiles ?? [],
      activeProfileId: parsed.activeProfileId ?? null,
    };
  } catch {
    return { profiles: [], activeProfileId: null };
  }
}

function save(state: Persisted) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

function loadToken(): string | null {
  try {
    return sessionStorage.getItem(SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

function saveToken(token: string) {
  try {
    sessionStorage.setItem(SESSION_TOKEN_KEY, token);
  } catch {}
}

function clearToken() {
  try {
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
  } catch {}
}

function errorMessage(err: unknown): string {
  if (err instanceof SDKError) return err.message;
  return "Something went wrong. Please try again.";
}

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
  profiles: Profile[];
  activeProfileId: string | null;
  /** Restored from sessionStorage on load — survives page refresh, clears on tab close. */
  activeToken: string | null;
  isAuthenticated: boolean;
  /** False until boot-time token validation completes. */
  hasHydrated: boolean;
  // Auth-flow form state (NOT persisted — transient pre-auth UI state)
  authBackendUrl: string | null;
  authInstallLabel: string | null;
  authUsername: string;
  setAuthBackendUrl: (url: string) => void;
  setAuthUsername: (username: string) => void;
  prefillFromProfile: (profile: Profile) => void;
  resetAuthFlow: () => void;
  addProfile: (
    backendUrl: string,
    username: string,
    password: string,
  ) => Promise<AddProfileResult>;
  switchProfile: (profileId: string) => Promise<SwitchProfileResult>;
  removeProfile: (profileId: string) => Promise<void>;
  signOut: () => void;
  setHasHydrated: (value: boolean) => void;
}

const initial = load();
const initialToken = loadToken();
const initialActive = initial.activeProfileId
  ? (initial.profiles.find((p) => p.id === initial.activeProfileId) ?? null)
  : null;

export const useSessionStore = create<SessionState>((set, get) => {
  const getAuthToken = () => get().activeToken;

  const onUnauthorized = () => {
    if (!get().isAuthenticated) return;
    get().signOut();
  };

  const clientFor = (url: string) =>
    getSessionClient(url, {
      getAuthToken,
      onUnauthorized,
    });

  // Boot-time token validation — validates the stored token and refreshes
  // user/person/privileges before marking the session as hydrated.
  // hasHydrated starts false and flips to true when this resolves.
  void (async () => {
    try {
      if (initialActive && initialToken) {
        // Prime the auth client cache with the 401 handler before any component
        // renders — existing authenticated users never trigger addProfile on resume.
        clientFor(initialActive.backendUrl);

        const bootClient = new HttpClient({
          baseUrl: initialActive.backendUrl,
          getAuthToken: () => initialToken,
        });
        try {
          const account = await getAccount(bootClient, initialActive.user.id);
          const freshProfile: Profile = {
            ...initialActive,
            user: account.user,
            person: account.person,
            isSuperAdmin: account.is_super_admin,
            privileges: account.privileges,
          };
          const profiles = initial.profiles.map((p) =>
            p.id === freshProfile.id ? freshProfile : p,
          );
          save({ profiles, activeProfileId: initialActive.id });
          set({ profiles });
          await applyProfile(freshProfile);
        } catch (err) {
          if (err instanceof SDKError && err.statusCode === 401) {
            // Token expired or revoked — silent redirect to login.
            clearToken();
            save({ profiles: initial.profiles, activeProfileId: null });
            useAbilityStore.getState().clearRules();
            set({
              activeProfileId: null,
              activeToken: null,
              isAuthenticated: false,
            });
            return;
          }
          // Network unreachable — proceed with cached profile.
          await applyProfile(initialActive);
        }
      }
    } finally {
      set({ hasHydrated: true });
    }
  })();

  return {
    profiles: initial.profiles,
    activeProfileId: initialActive ? initialActive.id : null,
    activeToken: initialToken,
    isAuthenticated: !!initialActive && !!initialToken,
    hasHydrated: false,

    authBackendUrl: null,
    authInstallLabel: null,
    authUsername: "",
    setAuthBackendUrl: (url) =>
      set({ authBackendUrl: url, authInstallLabel: installLabelFromUrl(url) }),
    setAuthUsername: (username) => set({ authUsername: username }),
    prefillFromProfile: (profile) =>
      set({
        authBackendUrl: profile.backendUrl,
        authInstallLabel: profile.installLabel,
        authUsername: profile.user.username,
      }),
    resetAuthFlow: () =>
      set({ authBackendUrl: null, authInstallLabel: null, authUsername: "" }),

    addProfile: async (backendUrl, username, password) => {
      const url = normalizeBackendUrl(backendUrl);
      if (!url) return { ok: false, error: "Enter a valid server URL." };
      if (!username.trim()) return { ok: false, error: "Enter your username." };

      const id = makeProfileId(url, username);
      // Anon client for login — the token doesn't exist yet.
      const anonClient = getSessionClient(url);

      try {
        const res = await login(anonClient, username.trim(), password);
        const profile: Profile = {
          id,
          backendUrl: url,
          installLabel: installLabelFromUrl(url),
          person: res.person,
          user: res.user,
          isSuperAdmin: res.is_super_admin,
          privileges: res.privileges,
        };
        const profiles = [
          ...get().profiles.filter((p) => p.id !== id),
          profile,
        ];
        save({ profiles, activeProfileId: id });
        saveToken(res.token);
        set({
          profiles,
          activeProfileId: id,
          activeToken: res.token,
          isAuthenticated: true,
        });
        await applyProfile(profile);
        return { ok: true, profileId: id };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },

    switchProfile: async (id) => {
      const profile = get().profiles.find((p) => p.id === id);
      if (!profile) return { ok: false, error: "Profile not found." };
      return {
        ok: false,
        error: "Sign in again to switch profiles.",
        requiresReauth: true,
      };
    },

    removeProfile: async (id) => {
      useUIStore.getState().forgetProfile(id);
      set((s) => {
        const wasActive = s.activeProfileId === id;
        const profiles = s.profiles.filter((p) => p.id !== id);
        const activeProfileId = wasActive ? null : s.activeProfileId;
        save({ profiles, activeProfileId });
        if (wasActive) clearToken();
        return {
          profiles,
          activeProfileId,
          activeToken: wasActive ? null : s.activeToken,
          isAuthenticated: wasActive ? false : s.isAuthenticated,
        };
      });
    },

    signOut: () => {
      const active = get().profiles.find((p) => p.id === get().activeProfileId);
      if (active) {
        void logout(clientFor(active.backendUrl));
      }
      clearToken();
      useAbilityStore.getState().clearRules();
      useUIStore.getState().clearActiveProfile();
      set((s) => {
        save({ profiles: s.profiles, activeProfileId: null });
        return {
          activeProfileId: null,
          activeToken: null,
          isAuthenticated: false,
        };
      });
    },

    setHasHydrated: (value) => set({ hasHydrated: value }),
  };
});
