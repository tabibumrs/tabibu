import { useMemo } from "react";
import { MODULE_SUBJECT } from "@/lib/ability";
import {
  MODULE_IDS,
  MODULES,
  hasMatchingDepartment,
  type ScreenModule,
} from "@/lib/modules";
import { useAbilityStore } from "@/store/ability-store";
import { useReferenceStore } from "@/store/reference-store";

/**
 * The single chokepoint for "which modules should render right now" — every
 * nav surface reads this instead of re-deriving its own filter.
 *
 * Combines two checks: CASL privilege (`ability.can("view", ...)`) and, for
 * `departmentGated` modules, a fuzzy department match. The department check
 * can't live in CASL rules because those are set synchronously at
 * login/rehydrate, before `useReferenceStore.fetchAll()` has resolved —
 * composing it here instead lets visibility recompute reactively once
 * `departments` arrives. Until `loaded`, department-gated modules default to
 * privilege-only visibility rather than hiding.
 */
export function useVisibleModules(): ScreenModule[] {
  const ability = useAbilityStore((s) => s.ability);
  const departments = useReferenceStore((s) => s.departments);
  const loaded = useReferenceStore((s) => s.loaded);

  return useMemo(
    () =>
      MODULE_IDS.filter((id) => {
        if (!ability.can("view", MODULE_SUBJECT[id])) return false;
        const mod = MODULES[id];
        if (!mod.departmentGated || !loaded) return true;
        return hasMatchingDepartment(mod.label, departments);
      }),
    [ability, departments, loaded],
  );
}
