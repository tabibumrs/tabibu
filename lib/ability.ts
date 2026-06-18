import { Ability, type RawRuleOf } from "@casl/ability";
import { MODULE_REGISTRY } from "./modules";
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
