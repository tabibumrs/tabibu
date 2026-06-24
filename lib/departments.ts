/**
 * Department view presets — which modules a department pins by default.
 *
 * Different departments start with different rails (design.md §5.2). A user's
 * stars (store/workspace-store.ts) override/extend the preset, but this is the
 * sensible out-of-the-box rail for each role. Keys mirror `departments.code`
 * from the schema so this can later be hydrated from the backend.
 *
 * `dashboard` and `settings` are always available and need not be listed.
 */
import type { ScreenModule } from "./modules";

export type DepartmentPreset = {
  /** Matches departments.code in the DB. */
  readonly code: string;
  readonly label: string;
  /** Modules pinned to the rail by default, in display order. */
  readonly defaultModules: readonly ScreenModule[];
};

export const DEPARTMENT_PRESETS = {
  reception: {
    code: "reception",
    label: "Reception / Registration",
    defaultModules: ["patients", "triage"],
  },
  triage: {
    code: "triage",
    label: "Triage",
    defaultModules: ["triage", "patients", "clinical-operations"],
  },
  outpatient: {
    code: "outpatient",
    label: "Outpatient / Consultation",
    defaultModules: ["clinical-operations", "patients", "laboratory", "pharmacy"],
  },
  laboratory: {
    code: "laboratory",
    label: "Laboratory",
    defaultModules: ["laboratory", "patients"],
  },
  pharmacy: {
    code: "pharmacy",
    label: "Pharmacy",
    defaultModules: ["pharmacy", "patients"],
  },
  admin: {
    code: "admin",
    label: "Administration",
    defaultModules: ["patients", "reports", "clinical-operations", "laboratory", "pharmacy"],
  },
} satisfies Record<string, DepartmentPreset>;

export type DepartmentCode = keyof typeof DEPARTMENT_PRESETS;

/** Default department until a real user/department is wired from the backend. */
export const DEFAULT_DEPARTMENT: DepartmentCode = "outpatient";

export function presetModules(code: DepartmentCode): readonly ScreenModule[] {
  return DEPARTMENT_PRESETS[code].defaultModules;
}
