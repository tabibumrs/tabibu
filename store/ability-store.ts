import { create } from "zustand";
import { createAbility, type AppAbility, type AppRule } from "@/lib/ability";

interface AbilityState {
  ability: AppAbility;
  /** Called after login with the signed-in persona's/backend's rules. */
  setRules: (rules: AppRule[]) => void;
  /** Reset to empty (no permissions) — called on logout. */
  clearRules: () => void;
}

// Start locked: no permissions until a user signs in. The session store
// (store/session-store.ts) calls setRules on login and re-applies them on
// rehydrate; useScreenAccess then gates every screen behind the login flow.
export const useAbilityStore = create<AbilityState>((set) => ({
  ability: createAbility([]),
  setRules: (rules) => set({ ability: createAbility(rules) }),
  clearRules: () => set({ ability: createAbility([]) }),
}));
