import { useAbilityStore } from "@/store/ability-store";
import type { AppActions, AppSubject } from "@/lib/ability";

export function useCan(action: AppActions, subject: AppSubject): boolean {
  return useAbilityStore((s) => s.ability.can(action, subject));
}
