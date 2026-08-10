/**
 * Central module registry — single source of truth for every module in Tabibu.
 *
 * Module IDs match backend module names exactly so that privilege strings
 * returned by POST /v1/account/login (e.g. "clinical:read") map directly to
 * module visibility via rulesFromPrivileges() — no translation layer needed.
 * Frontend CASL is module-level only; fine-grained within-module permissions
 * are enforced by the backend API.
 *
 * Adding a module means adding one entry here. The ScreenModule union type,
 * CASL subject names, API prefixes, icon names, owned routes, and per-module
 * quick actions are all derived from this object — never repeated manually.
 * See design.md §2 and §8.
 */

/** Sidebar grouping — modules cluster under these headings in the expanded rail. */
export type ModuleGroup =
  | "Clinical"
  | "Diagnostics"
  | "Insights"
  | "System"
  | "Finance";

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
  /**
   * Backend privilege string that grants access to this module (e.g.
   * "patients:read"). Modules with "always" are visible to every signed-in
   * user (dashboard, settings) — they don't require a specific privilege.
   */
  readonly requiredPrivilege: string | "always";
  /** Heading this module sits under in the expanded sidebar rail. */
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
    sfSymbol: "house",
    routes: ["/", "/index"],
    apiPrefix: "/api/dashboard",
    requiredPrivilege: "always",
    group: "System",
  },
  patients: {
    id: "patients",
    label: "Patients",
    caslSubject: "Patients",
    sfSymbol: "person.2.fill",
    routes: ["/patients"],
    apiPrefix: "/api/patients",
    requiredPrivilege: "patients:read",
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
    requiredPrivilege: "visits:read",
    group: "Clinical",
    quickAction: {
      label: "Check Vitals",
      sfSymbol: "heart.text.square",
      needsPatient: true,
    },
  },
  visits: {
    id: "visits",
    label: "Visits",
    caslSubject: "Visits",
    sfSymbol: "calendar.badge.plus",
    routes: ["/visits"],
    apiPrefix: "/api/visits",
    requiredPrivilege: "visits:read",
    group: "Clinical",
  },
  clinical: {
    id: "clinical",
    label: "Clinical",
    caslSubject: "Clinical",
    sfSymbol: "cross.case.fill",
    routes: ["/clinical"],
    apiPrefix: "/api/clinical",
    requiredPrivilege: "clinical:read",
    group: "Clinical",
    quickAction: {
      label: "Start Consultation",
      sfSymbol: "stethoscope",
      needsPatient: true,
    },
  },
  orders: {
    id: "orders",
    label: "Orders",
    caslSubject: "Orders",
    sfSymbol: "list.clipboard",
    routes: ["/orders"],
    apiPrefix: "/api/orders",
    requiredPrivilege: "orders:read",
    group: "Clinical",
    quickAction: {
      label: "New Order",
      sfSymbol: "plus",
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
    requiredPrivilege: "orders:read",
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
    requiredPrivilege: "orders:read",
    group: "Diagnostics",
    quickAction: {
      label: "New Lab Order",
      sfSymbol: "testtube.2",
      needsPatient: true,
    },
  },
  billing: {
    id: "billing",
    label: "Billing",
    caslSubject: "Billing",
    sfSymbol: "creditcard.fill",
    routes: ["/billing"],
    apiPrefix: "/api/billing",
    requiredPrivilege: "billing:read",
    group: "Finance",
  },
  reports: {
    id: "reports",
    label: "Reports",
    caslSubject: "Reports",
    sfSymbol: "chart.xyaxis.line",
    routes: ["/reports"],
    apiPrefix: "/api/reports",
    requiredPrivilege: "reports:read",
    group: "Insights",
  },
  inventory: {
    id: "inventory",
    label: "Inventory",
    caslSubject: "Inventory",
    sfSymbol: "shippingbox.fill",
    routes: ["/inventory"],
    apiPrefix: "/api/inventory",
    requiredPrivilege: "inventory:read",
    group: "System",
  },
  notifications: {
    id: "notifications",
    label: "Notifications",
    caslSubject: "Notifications",
    sfSymbol: "bell.fill",
    routes: ["/notifications"],
    apiPrefix: "/api/notifications",
    requiredPrivilege: "always",
    group: "System",
  },
  admin: {
    id: "admin",
    label: "Admin",
    caslSubject: "Admin",
    sfSymbol: "shield.fill",
    routes: ["/admin"],
    apiPrefix: "/api/admin",
    requiredPrivilege: "admin:users:manage",
    group: "System",
  },
  settings: {
    id: "settings",
    label: "Settings",
    caslSubject: "Settings",
    sfSymbol: "gearshape.fill",
    routes: ["/settings"],
    apiPrefix: "/api/settings",
    requiredPrivilege: "always",
    group: "System",
  },
  extensions: {
    id: "extensions",
    label: "Extensions",
    caslSubject: "Extensions",
    sfSymbol: "puzzlepiece.extension.fill",
    routes: ["/extensions"],
    apiPrefix: "/api/extensions",
    requiredPrivilege: "admin:extensions:view",
    group: "System",
  },
  // Foundation only — the backend forms module (modules/forms/) still has
  // no routes wired (RegisterRoutes is an empty body), but its privileges
  // package (forms:read/write/manage) is registered, so this can gate on
  // the real privilege like every other module instead of "always".
  forms: {
    id: "forms",
    label: "Forms",
    caslSubject: "Forms",
    sfSymbol: "doc.text.fill",
    routes: ["/forms"],
    apiPrefix: "/api/forms",
    requiredPrivilege: "forms:read",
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

/** Derives the active top-level module/tab from a pathname — "index" for
 * the dashboard root, otherwise the first path segment (e.g. "/patients/123"
 * → "patients"). Not narrowed to ScreenModule since a pathname can point at
 * a non-module route too (e.g. "/new-form", "/settings"). Shared by
 * useModuleNav (nav highlighting) and store/route-store.ts (a plain global
 * outside React that stores can't call usePathname() from directly). */
export function activeModuleFromPathname(pathname: string): string {
  if (pathname === "/" || pathname === "/index") return "index";
  return pathname.split("/")[1] ?? "index";
}
