import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAbilityStore } from "@/store/ability-store";
import { useUIStore } from "@/store/ui-store";
import {
  DEMO_PASSWORD,
  getPersona,
  rulesForPersona,
} from "@/lib/auth/personas";
import type { DepartmentCode } from "@/lib/departments";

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
 * Session store (mock auth — no backend yet, mirrors the seeded clinic-store).
 *
 * On a successful sign-in this store does three things the design system relies
 * on (design.md §5.2, hooks/use-screen-access):
 *   1. records the current user,
 *   2. pushes the persona's CASL rules into ability-store (`setRules`), and
 *   3. switches the active department so the rail shows the right preset.
 *
 * CASL rules are NOT persisted (ability-store holds them in memory), so on app
 * relaunch `onRehydrateStorage` re-applies them from the stored persona. The
 * department is left untouched on rehydrate so the user's starred modules
 * (persisted in ui-store) survive a reload.
 */
export type SessionUser = {
  personaId: string;
  displayName: string;
  role: string;
  username: string;
  department: DepartmentCode;
};

export type SignInResult = { ok: true } | { ok: false; error: string };

interface SessionState {
  user: SessionUser | null;
  isAuthenticated: boolean;
  /** True once the persisted session has been read from storage. */
  hasHydrated: boolean;
  signIn: (personaId: string, username: string, password: string) => SignInResult;
  signOut: () => void;
  setHasHydrated: (value: boolean) => void;
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      hasHydrated: false,

      signIn: (personaId, username, password) => {
        const persona = getPersona(personaId);
        if (!persona) return { ok: false, error: "Unknown staff persona." };
        if (!username.trim()) return { ok: false, error: "Enter your username." };
        if (password !== DEMO_PASSWORD) {
          return { ok: false, error: "Incorrect password." };
        }

        const user: SessionUser = {
          personaId: persona.id,
          displayName: persona.displayName,
          role: persona.role,
          username: username.trim(),
          department: persona.department,
        };

        // Apply permissions + switch the rail to this persona's department.
        useAbilityStore.getState().setRules(rulesForPersona(persona));
        useUIStore.getState().setDepartment(persona.department);

        set({ user, isAuthenticated: true });
        return { ok: true };
      },

      signOut: () => {
        useAbilityStore.getState().clearRules();
        set({ user: null, isAuthenticated: false });
      },

      setHasHydrated: (value) => set({ hasHydrated: value }),
    }),
    {
      name: "tabibu-session",
      storage: createJSONStorage(() => safeStorage),
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        // Re-apply the in-memory CASL rules for a restored session.
        if (state?.user) {
          const persona = getPersona(state.user.personaId);
          if (persona) {
            useAbilityStore.getState().setRules(rulesForPersona(persona));
          }
        }
        useSessionStore.getState().setHasHydrated(true);
      },
    },
  ),
);
