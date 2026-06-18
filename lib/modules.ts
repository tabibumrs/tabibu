/**
 * Central module registry — single source of truth for every module in Tabibu.
 *
 * Adding a module means adding one entry here. The ScreenModule union type,
 * CASL subject names, API prefixes, icon names, and owned routes are all
 * derived from this object — never repeated manually elsewhere.
 */
type ModuleEntry = {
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
};

export const MODULE_REGISTRY = {
  dashboard: {
    id: "dashboard",
    label: "Dashboard",
    caslSubject: "Dashboard",
    sfSymbol: "square.grid.2x2.fill",
    routes: ["/", "/index"],
    apiPrefix: "/api/dashboard",
  },
  patients: {
    id: "patients",
    label: "Patients",
    caslSubject: "Patients",
    sfSymbol: "person.2.fill",
    routes: ["/patients"],
    apiPrefix: "/api/patients",
  },
  triage: {
    id: "triage",
    label: "Triage",
    caslSubject: "Triage",
    sfSymbol: "waveform.path.ecg",
    routes: ["/triage"],
    apiPrefix: "/api/triage",
  },
  "clinical-operations": {
    id: "clinical-operations",
    label: "Clinical Operations",
    caslSubject: "ClinicalOperations",
    sfSymbol: "cross.case.fill",
    routes: ["/clinical-operations"],
    apiPrefix: "/api/clinical-operations",
  },
  pharmacy: {
    id: "pharmacy",
    label: "Pharmacy",
    caslSubject: "Pharmacy",
    sfSymbol: "pills.fill",
    routes: ["/pharmacy"],
    apiPrefix: "/api/pharmacy",
  },
  laboratory: {
    id: "laboratory",
    label: "Laboratory",
    caslSubject: "Laboratory",
    sfSymbol: "testtube.2",
    routes: ["/laboratory"],
    apiPrefix: "/api/laboratory",
  },
  reports: {
    id: "reports",
    label: "Reports",
    caslSubject: "Reports",
    sfSymbol: "chart.xyaxis.line",
    routes: ["/reports"],
    apiPrefix: "/api/reports",
  },
  settings: {
    id: "settings",
    label: "Settings",
    caslSubject: "Settings",
    sfSymbol: "gearshape.fill",
    routes: ["/settings"],
    apiPrefix: "/api/settings",
  },
} satisfies Record<string, ModuleEntry>;

/** Union of all registered module identifiers — derived, never hand-written. */
export type ScreenModule = keyof typeof MODULE_REGISTRY;

/** Full definition object for a single module. */
export type ModuleConfig = (typeof MODULE_REGISTRY)[ScreenModule];
