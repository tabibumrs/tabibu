import { create } from "zustand";
import {
  createAbility,
  ADMIN_RULES,
  type AppAbility,
  type AppRule,
} from "@/lib/ability";

interface AbilityState {
  ability: AppAbility;
  /** Called after login with rules returned from the backend. */
  setRules: (rules: AppRule[]) => void;
  /** Reset to empty (no permissions) — called on logout. */
  clearRules: () => void;
}

export const useAbilityStore = create<AbilityState>((set) => ({
  ability: createAbility(ADMIN_RULES),
  setRules: (rules) => set({ ability: createAbility(rules) }),
  clearRules: () => set({ ability: createAbility([]) }),
}));
