/**
 * Central module registry — single source of truth for every module in Tabibu.
 *
 * Module IDs match backend module names exactly, so privilege strings from
 * POST /v1/account/login (e.g. "clinical:read") map directly via
 * rulesFromPrivileges() with no translation layer. Frontend CASL is
 * module-level only; fine-grained permissions are enforced by the backend.
 *
 * Adding a module means adding one entry here — ScreenModule, CASL subjects,
 * icons, and quick actions are all derived from it. See docs/architecture.md, Layout.
 *
 * Visibility is `requiredPrivilege` (can this user see it) AND, for
 * `departmentGated` modules, `hasMatchingDepartment` (does this hospital run
 * a matching department). `departmentGated` is only for modules riding on
 * another module's data with no dedicated backend package of their own
 * (triage, pharmacy, laboratory, reports) — every real/platform module runs
 * in every install regardless of department, so privilege alone gates those.
 */

/** Department shape this file needs — kept structural (not importing
 * `Department` from `@/types/admin`) so this stays a plain data + helpers
 * module with no store/type coupling beyond what it actually reads. */
interface DepartmentLike {
  readonly name: string;
  readonly is_active: boolean;
  readonly retired: boolean;
}

/** Sidebar grouping — modules cluster under these headings in the expanded rail. */
export type ModuleGroup =
  "Clinical" | "Diagnostics" | "Insights" | "System" | "Finance" | "Orders" | "Administration";

export type ModuleEntry = {
  readonly id: string;
  /** Human-readable display name. Also the string fuzzy-matched against
   * department names when `departmentGated` is true — see `hasMatchingDepartment`. */
  readonly label: string;
  /** CASL subject used in permission rules. Must be PascalCase to match backend. */
  readonly caslSubject: string;
  /** SF Symbol name for the navigation icon. */
  readonly sfSymbol: string;
  /**
   * Backend privilege string that grants access to this module (e.g.
   * "patients:read"). Modules with "always" are visible to every signed-in
   * user (dashboard, settings) — they don't require a specific privilege.
   * A trailing ":*" ("admin:*") matches any privilege under that prefix.
   */
  readonly requiredPrivilege: string | "always";
  /** Heading this module sits under in the expanded sidebar rail. */
  readonly group: ModuleGroup;
  /**
   * When true, additionally requires a matching department (fuzzy-matched
   * by `label`, see `hasMatchingDepartment`) on top of `requiredPrivilege`.
   * Reserve for modules with no dedicated backend package (see file header).
   */
  readonly departmentGated?: boolean;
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
    requiredPrivilege: "always",
    group: "System",
  },
  patients: {
    id: "patients",
    label: "Patients",
    caslSubject: "Patients",
    sfSymbol: "person.2.fill",
    requiredPrivilege: "patients:read",
    group: "Clinical",
    quickAction: { label: "New Patient", sfSymbol: "person.badge.plus" },
  },
  triage: {
    id: "triage",
    label: "Triage",
    caslSubject: "Triage",
    sfSymbol: "waveform.path.ecg",
    requiredPrivilege: "visits:read",
    group: "Clinical",
    departmentGated: true,
    quickAction: {
      label: "Check Vitals",
      sfSymbol: "heart.text.square",
      needsPatient: true,
    },
  },
  appointments: {
    id: "appointments",
    label: "Appointments",
    caslSubject: "Appointments",
    sfSymbol: "calendar",
    requiredPrivilege: "visits:read",
    group: "Clinical",
    quickAction: { label: "Book Appointment", sfSymbol: "calendar.badge.plus" },
  },
  visits: {
    id: "visits",
    label: "Visits",
    caslSubject: "Visits",
    sfSymbol: "calendar.badge.plus",
    requiredPrivilege: "visits:read",
    group: "Clinical",
  },
  persons: {
    id: "persons",
    label: "Persons",
    caslSubject: "Persons",
    sfSymbol: "person.crop.circle.fill",
    requiredPrivilege: "persons:read",
    group: "Administration",
  },
  orders: {
    id: "orders",
    label: "Orders",
    caslSubject: "Orders",
    sfSymbol: "list.clipboard",
    requiredPrivilege: "orders:read",
    group: "Orders",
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
    requiredPrivilege: "orders:read",
    group: "Diagnostics",
    departmentGated: true,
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
    requiredPrivilege: "orders:read",
    group: "Diagnostics",
    departmentGated: true,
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
    requiredPrivilege: "billing:read",
    group: "Finance",
  },
  reports: {
    id: "reports",
    label: "Reports",
    caslSubject: "Reports",
    sfSymbol: "chart.xyaxis.line",
    // No backend reports:* privilege exists — the screen is built from
    // GET /dashboard, which already gates each section by role, so every
    // signed-in user sees the reports their role allows.
    requiredPrivilege: "always",
    group: "Insights",
  },
  inventory: {
    id: "inventory",
    label: "Inventory",
    caslSubject: "Inventory",
    sfSymbol: "shippingbox.fill",
    requiredPrivilege: "inventory:read",
    group: "Orders",
  },
  notifications: {
    id: "notifications",
    label: "Notifications",
    caslSubject: "Notifications",
    sfSymbol: "bell.fill",
    requiredPrivilege: "always",
    group: "System",
  },
  admin: {
    id: "admin",
    label: "Admin",
    caslSubject: "Admin",
    sfSymbol: "shield.fill",
    // Any admin:* privilege — each tab checks its own (users, roles, …).
    requiredPrivilege: "admin:*",
    group: "Administration",
  },
  settings: {
    id: "settings",
    label: "Settings",
    caslSubject: "Settings",
    sfSymbol: "gearshape.fill",
    requiredPrivilege: "always",
    group: "System",
  },
  extensions: {
    id: "extensions",
    label: "Extensions",
    caslSubject: "Extensions",
    sfSymbol: "puzzlepiece.extension.fill",
    requiredPrivilege: "admin:extensions:view",
    group: "System",
  },
  // Foundation only — forms module has no routes wired yet, but its
  // privileges package is registered like a real module, so it gates on
  // the real privilege (not "always") and stays ungated by department.
  forms: {
    id: "forms",
    label: "Forms",
    caslSubject: "Forms",
    sfSymbol: "doc.text.fill",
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

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Classic Levenshtein edit distance — small inputs only (module labels and
 * department names are a handful of words), so the plain O(a*b) DP table is
 * plenty fast and needs no library. */
function levenshtein(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dist: number[][] = Array.from({ length: rows }, (_, i) =>
    Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dist[i][j] = Math.min(
        dist[i - 1][j] + 1,
        dist[i][j - 1] + 1,
        dist[i - 1][j - 1] + cost,
      );
    }
  }
  return dist[rows - 1][cols - 1];
}

/** 0..1, 1 = identical. */
function similarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a, b) / maxLen;
}

/** Typo-tolerant enough to survive a one- or two-character slip on a
 * department name ("Triege", "Laboratary") without matching unrelated
 * departments. Tuned empirically, not derived from anything principled. */
const FUZZY_MATCH_THRESHOLD = 0.72;

/**
 * Does any active department line up with this module's `label`? Decides
 * whether a `departmentGated` module is visible. Exact/substring match
 * short-circuits ("Triage Unit" contains "Triage"); otherwise falls back to
 * Levenshtein similarity so a typo in the department name doesn't hide the
 * module.
 */
export function hasMatchingDepartment(
  moduleLabel: string,
  departments: readonly DepartmentLike[],
): boolean {
  const normLabel = normalize(moduleLabel);
  if (!normLabel) return false;
  return departments.some((dept) => {
    if (!dept.is_active || dept.retired) return false;
    const normName = normalize(dept.name);
    if (!normName) return false;
    if (normName.includes(normLabel) || normLabel.includes(normName)) {
      return true;
    }
    return similarity(normLabel, normName) >= FUZZY_MATCH_THRESHOLD;
  });
}
