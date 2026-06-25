/**
 * Staff personas — the different staff that sign in to Tabibu.
 *
 * The schema models every staff member as one `users` row = role + department +
 * specialty (see tabibu_schema.sql §3). The design system turns that into
 * different *default rails* via the department presets (design.md §5.2,
 * lib/departments.ts). A persona therefore pairs a role identity with a
 * `DepartmentCode`, and its CASL rules are derived from that department's
 * preset modules — never a hand-maintained parallel list.
 *
 * This is mock/seed data (no backend yet), mirroring the seeded clinic-store
 * approach. Replace `signIn` validation with a real endpoint later; the rule
 * shape (AppRule[]) already matches what `ability-store.setRules` expects.
 */
import { ADMIN_RULES, MODULE_SUBJECT, type AppRule } from "@/lib/ability";
import { presetModules, type DepartmentCode } from "@/lib/departments";
import type { ScreenModule } from "@/lib/modules";

export type StaffPersona = {
  /** Stable id (also the persisted session key). */
  readonly id: string;
  /** Role title shown on the persona card. */
  readonly role: string;
  /** Seeded display name of the person behind the account. */
  readonly displayName: string;
  /** One-line description of what this persona does. */
  readonly blurb: string;
  /** Icon (SF Symbol name mapped in icon-symbol). */
  readonly sfSymbol: string;
  /** Department preset that drives this persona's default rail. */
  readonly department: DepartmentCode;
  /** Pre-filled demo username. */
  readonly demoUsername: string;
  /** Full system access (manage all). */
  readonly admin?: boolean;
};

/** Shared demo password for every seeded persona (mock auth only). */
export const DEMO_PASSWORD = "tabibu123";

/** Always reachable regardless of department. */
const BASE_MODULES: readonly ScreenModule[] = ["dashboard", "settings"];

export const PERSONAS: readonly StaffPersona[] = [
  {
    id: "reception",
    role: "Receptionist",
    displayName: "Achieng Odhiambo",
    blurb: "Register patients and route them to the queue.",
    sfSymbol: "person.badge.plus",
    department: "reception",
    demoUsername: "reception",
  },
  {
    id: "triage",
    role: "Triage Nurse",
    displayName: "Brian Mwangi",
    blurb: "Capture vitals and set triage priority.",
    sfSymbol: "heart.text.square",
    department: "triage",
    demoUsername: "nurse",
  },
  {
    id: "clinician",
    role: "Clinician",
    displayName: "Dr. Wilson Kamau",
    blurb: "Consult, diagnose, and place orders.",
    sfSymbol: "stethoscope",
    department: "outpatient",
    demoUsername: "doctor",
  },
  {
    id: "lab",
    role: "Lab Technologist",
    displayName: "Faith Njeri",
    blurb: "Work the lab worklist and enter results.",
    sfSymbol: "testtube.2",
    department: "laboratory",
    demoUsername: "lab",
  },
  {
    id: "pharmacy",
    role: "Pharmacist",
    displayName: "Samuel Otieno",
    blurb: "Dispense medication and manage stock.",
    sfSymbol: "pills.fill",
    department: "pharmacy",
    demoUsername: "pharmacy",
  },
  {
    id: "admin",
    role: "Administrator",
    displayName: "Grace Wanjiru",
    blurb: "Full access to every module and report.",
    sfSymbol: "gearshape.fill",
    department: "admin",
    demoUsername: "admin",
    admin: true,
  },
];

export function getPersona(id: string): StaffPersona | undefined {
  return PERSONAS.find((p) => p.id === id);
}

/**
 * CASL rules for a persona. Admins manage everything; everyone else gets
 * `manage` on the modules their department pins by default, plus the always-on
 * dashboard and settings. Derived from the department preset so the rail and
 * the permissions can never drift apart.
 */
export function rulesForPersona(persona: StaffPersona): AppRule[] {
  if (persona.admin) return ADMIN_RULES;

  const modules = new Set<ScreenModule>([
    ...BASE_MODULES,
    ...presetModules(persona.department),
  ]);

  return [...modules].map((module) => ({
    action: "manage",
    subject: MODULE_SUBJECT[module],
  }));
}
