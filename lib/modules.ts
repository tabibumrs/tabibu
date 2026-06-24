/**
 * Central module registry — single source of truth for every module in Tabibu.
 *
 * Adding a module means adding one entry here. The ScreenModule union type,
 * CASL subject names, API prefixes, icon names, owned routes, sidebar grouping,
 * and per-module quick actions are all derived from this object — never repeated
 * manually elsewhere. See design.md §2 and §8.
 */

/** Sidebar grouping — modules cluster under these headings when the rail expands. */
export type ModuleGroup = "Clinical" | "Diagnostics" | "Insights" | "System";

export type ModuleEntry = {
  readonly id: string;
  /** Human-readable display name. */
  readonly label: string;
  /** CASL subject used in permission rules. Must be PascalCase to match backend. */
  readonly caslSubject: string;
  /** SF Symbol name for the navigation icon. */
  readonly sfSymbol: string;
  /** All Expo Router paths that belong to this module. */
  readonly routes: readonly string[];
  /** Base URL prefix for every API call owned by this module. */
  readonly apiPrefix: string;
  /** Heading this module sits under in the expanded rail. */
  readonly group: ModuleGroup;
  /**
   * The single primary action this module surfaces (in the screen top bar and
   * on the dashboard quick-action grid). Omit for modules with no create action.
   */
  readonly quickAction?: {
    readonly label: string;
    readonly sfSymbol: string;
    /** When true, the action needs a patient chosen first (opens spotlight). */
    readonly needsPatient?: boolean;
  };
};

export const MODULE_REGISTRY = {
  dashboard: {
    id: "dashboard",
    label: "Dashboard",
    caslSubject: "Dashboard",
    sfSymbol: "square.grid.2x2.fill",
    routes: ["/", "/index"],
    apiPrefix: "/api/dashboard",
    group: "Clinical",
  },
  patients: {
    id: "patients",
    label: "Patients",
    caslSubject: "Patients",
    sfSymbol: "person.2.fill",
    routes: ["/patients"],
    apiPrefix: "/api/patients",
    group: "Clinical",
    quickAction: { label: "New Patient", sfSymbol: "person.badge.plus" },
  },
  triage: {
    id: "triage",
    label: "Triage",
    caslSubject: "Triage",
    sfSymbol: "waveform.path.ecg",
    routes: ["/triage"],
    apiPrefix: "/api/triage",
    group: "Clinical",
    quickAction: {
      label: "Check Vitals",
      sfSymbol: "heart.text.square",
      needsPatient: true,
    },
  },
  "clinical-operations": {
    id: "clinical-operations",
    label: "Consults",
    caslSubject: "ClinicalOperations",
    sfSymbol: "cross.case.fill",
    routes: ["/clinical-operations"],
    apiPrefix: "/api/clinical-operations",
    group: "Clinical",
    quickAction: {
      label: "Start Consultation",
      sfSymbol: "stethoscope",
      needsPatient: true,
    },
  },
  pharmacy: {
    id: "pharmacy",
    label: "Pharmacy",
    caslSubject: "Pharmacy",
    sfSymbol: "pills.fill",
    routes: ["/pharmacy"],
    apiPrefix: "/api/pharmacy",
    group: "Diagnostics",
    quickAction: {
      label: "New Dispense",
      sfSymbol: "pills",
      needsPatient: true,
    },
  },
  laboratory: {
    id: "laboratory",
    label: "Laboratory",
    caslSubject: "Laboratory",
    sfSymbol: "testtube.2",
    routes: ["/laboratory"],
    apiPrefix: "/api/laboratory",
    group: "Diagnostics",
    quickAction: {
      label: "New Lab Order",
      sfSymbol: "testtube.2",
      needsPatient: true,
    },
  },
  reports: {
    id: "reports",
    label: "Reports",
    caslSubject: "Reports",
    sfSymbol: "chart.xyaxis.line",
    routes: ["/reports"],
    apiPrefix: "/api/reports",
    group: "Insights",
  },
  settings: {
    id: "settings",
    label: "Settings",
    caslSubject: "Settings",
    sfSymbol: "gearshape.fill",
    routes: ["/settings"],
    apiPrefix: "/api/settings",
    group: "System",
  },
} satisfies Record<string, ModuleEntry>;

/** Union of all registered module identifiers — derived, never hand-written. */
export type ScreenModule = keyof typeof MODULE_REGISTRY;

/**
 * Registry as a uniform `Record<ScreenModule, ModuleEntry>`. Use this when
 * reading OPTIONAL fields (e.g. `quickAction`): `satisfies` keeps each entry's
 * narrow literal type, so optional props don't exist on every union member.
 */
export const MODULES: Record<ScreenModule, ModuleEntry> = MODULE_REGISTRY;

/** Full definition object for a single module. */
export type ModuleConfig = (typeof MODULE_REGISTRY)[ScreenModule];

/** Ordered list of every module id, in registry (display) order. */
export const MODULE_IDS = Object.keys(MODULE_REGISTRY) as ScreenModule[];

/** Type guard: is this string a registered module id? */
export function isScreenModule(value: string): value is ScreenModule {
  return value in MODULE_REGISTRY;
}
