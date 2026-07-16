import { Ability, type RawRuleOf } from "@casl/ability";
import {
  MODULE_REGISTRY,
  MODULES,
  MODULE_IDS,
  isScreenModule,
} from "./modules";
import type { ScreenModule } from "./modules";

export type AppActions = "view" | "create" | "edit" | "delete" | "manage";

// Derived from the registry — adding a module automatically extends this union.
// Never maintain this list by hand again.
export type AppSubject =
  | (typeof MODULE_REGISTRY)[ScreenModule]["caslSubject"]
  | "all";

export type AppAbility = Ability<[AppActions, AppSubject]>;
export type AppRule = RawRuleOf<AppAbility>;

// Also derived: maps every module id to its CASL subject string.
export const MODULE_SUBJECT = Object.fromEntries(
  (Object.keys(MODULE_REGISTRY) as ScreenModule[]).map((key) => [
    key,
    MODULE_REGISTRY[key].caslSubject,
  ]),
) as Record<ScreenModule, AppSubject>;

export const ADMIN_RULES: AppRule[] = [{ action: "manage", subject: "all" }];

export function createAbility(rules: AppRule[] = ADMIN_RULES): AppAbility {
  return new Ability<[AppActions, AppSubject]>(rules);
}

// Backend privilege verb → CASL action. "write" and "manage" both map to CASL
// "manage" (implies all actions on that subject, including "view"). "view" is
// an explicit read-only admin verb. Extend here if the backend adds new verbs.
const PRIVILEGE_VERB_ACTION: Record<string, AppActions> = {
  read: "view",
  write: "manage",
  manage: "manage",
  view: "view",
};

/**
 * Turns the privilege list returned by POST /v1/account/login into CASL rules.
 *
 * Pass 1 — module visibility: iterates the module registry and grants "view"
 * to every module whose requiredPrivilege is "always" OR is present in the
 * user's privilege set. Using the registry as the loop avoids three classes
 * of bugs the previous approach had:
 *   • "always" modules (dashboard, notifications, settings) were never granted
 *     a rule because the backend never emits the string "always".
 *   • Multi-segment admin strings ("admin:users:manage") split incorrectly —
 *     the second segment ("users") was used as the verb and missed the map.
 *   • Cross-module shared privileges (triage → "visits:read", pharmacy/lab →
 *     "orders:read") created a rule for the wrong CASL subject.
 *
 * Pass 2 — write/manage rules: also create non-view rules from raw privilege
 * strings for any future fine-grained CASL checks inside a module screen.
 */
export function rulesFromPrivileges(
  privileges: readonly string[],
  isSuperAdmin: boolean,
): AppRule[] {
  if (isSuperAdmin) return ADMIN_RULES;

  const privilegeSet = new Set(privileges);
  const rules: AppRule[] = [];

  for (const moduleId of MODULE_IDS) {
    const mod = MODULES[moduleId];
    if (
      mod.requiredPrivilege === "always" ||
      privilegeSet.has(mod.requiredPrivilege)
    ) {
      rules.push({ action: "view", subject: mod.caslSubject });
    }
  }

  for (const privilege of privileges) {
    const parts = privilege.split(":");
    if (parts.length < 2) continue;
    const moduleId = parts[0];
    const verb = parts[parts.length - 1];
    const action = PRIVILEGE_VERB_ACTION[verb];
    if (!isScreenModule(moduleId) || !action || action === "view") continue;
    rules.push({ action, subject: MODULES[moduleId].caslSubject });
  }

  return rules;
}
