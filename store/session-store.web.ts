import { create } from "zustand";
import { useAbilityStore } from "@/store/ability-store";
import { useUIStore } from "@/store/ui-store";
import {
  DEMO_PASSWORD,
  getPersona,
  rulesForPersona,
} from "@/lib/auth/personas";
import type { DepartmentCode } from "@/lib/departments";

/**
 * Web variant of the session store.
 *
 * The native store (session-store.ts) uses `zustand/middleware` persist +
 * AsyncStorage. On web that pulls in an `import.meta` that the classic web
 * bundle can't parse ("Cannot use 'import.meta' outside a module"), and the
 * Node SSR pass has no `window`. So — exactly like ui-store.web.ts — the web
 * build persists manually through guarded `localStorage`, with no middleware
 * and no AsyncStorage. localStorage is synchronous, so the session is loaded
 * up front and `hasHydrated` starts true.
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
  hasHydrated: boolean;
  signIn: (personaId: string, username: string, password: string) => SignInResult;
  signOut: () => void;
  setHasHydrated: (value: boolean) => void;
}

const STORAGE_KEY = "tabibu-session";

function loadUser(): SessionUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { user?: SessionUser | null };
    return parsed.user ?? null;
  } catch {
    return null;
  }
}

function saveUser(user: SessionUser | null) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ user, isAuthenticated: !!user }),
    );
  } catch {}
}

const savedUser = loadUser();

// Re-apply the in-memory CASL rules for a restored session at module load.
if (savedUser) {
  const persona = getPersona(savedUser.personaId);
  if (persona) {
    useAbilityStore.getState().setRules(rulesForPersona(persona));
  }
}

export const useSessionStore = create<SessionState>((set) => ({
  user: savedUser,
  isAuthenticated: !!savedUser,
  hasHydrated: true,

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

    saveUser(user);
    set({ user, isAuthenticated: true });
    return { ok: true };
  },

  signOut: () => {
    useAbilityStore.getState().clearRules();
    saveUser(null);
    set({ user: null, isAuthenticated: false });
  },

  setHasHydrated: (value) => set({ hasHydrated: value }),
}));
