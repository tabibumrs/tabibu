import { Ability, type RawRuleOf } from "@casl/ability";
import type { ScreenModule } from "@/components/screens/screen-layout/types";

export type AppActions = "view" | "create" | "edit" | "delete" | "manage";

export type AppSubject =
  | "Dashboard"
  | "Patients"
  | "Triage"
  | "ClinicalOperations"
  | "Pharmacy"
  | "Laboratory"
  | "Reports"
  | "Settings"
  | "all";

export type AppAbility = Ability<[AppActions, AppSubject]>;
export type AppRule = RawRuleOf<AppAbility>;

export const MODULE_SUBJECT: Record<ScreenModule, AppSubject> = {
  dashboard: "Dashboard",
  patients: "Patients",
  triage: "Triage",
  "clinical-operations": "ClinicalOperations",
  pharmacy: "Pharmacy",
  laboratory: "Laboratory",
  reports: "Reports",
  settings: "Settings",
};

export const ADMIN_RULES: AppRule[] = [{ action: "manage", subject: "all" }];

export function createAbility(rules: AppRule[] = ADMIN_RULES): AppAbility {
  return new Ability<[AppActions, AppSubject]>(rules);
}
