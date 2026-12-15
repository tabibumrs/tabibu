import type { Person } from "@/types/persons";
/**
 * A saved sign-in identity: one backend install + one account on it. Replaces
 * the old seeded "persona" concept (lib/auth/personas.ts, deleted) now that
 * the app only signs in against real, per-hospital backend installs.
 *
 * No `department` field — a signed-in user isn't tied to one department for
 * nav purposes. Privileges (via CASL, see store/session-store.ts
 * `applyProfile`) still decide whether this user is ALLOWED to view a
 * module; a second, independent check — does the hospital's own department
 * catalog (`useReferenceStore().departments`) have anything matching that
 * module — decides whether the module has anything to show at all for this
 * install. See hooks/use-visible-modules.ts, which composes both checks; the
 * department side is never baked into `Profile` or the CASL rule set itself.
 */
export type Profile = {
  readonly id: string;
  readonly backendUrl: string;
  readonly installLabel: string;
  readonly person: Person;
  readonly user: User;
  readonly isSuperAdmin: boolean;
  readonly privileges: readonly string[];
  readonly lastAuthenticatedAt?: number;
};

export type User = {
  id: string;
  person_id: string;
  username: string;
  password_hash: string;
  role_id: number;
  is_active: boolean;
  department_id: number;
  specialty: number;
  created_at: string;
  created_by: string;
  retired: boolean;
  retired_by: string;
  date_retired: string;
  retire_reason: string;
};

export type Role = {
  id: number;
  name: string;
  role_group: string;
  description?: string;
  retired: boolean;
  retired_by?: string;
  date_retired?: string;
  retire_reason?: string;
};

/** Mirrors `modules/admin/models.Department` exactly. Fetched via
 * GET /admin/departments (auth-only, no privilege check — same rationale
 * as /enums), cached in store/reference-store.ts. */
export interface Department {
  id: number;
  name: string;
  code: string;
  department_group: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
  retired: boolean;
  classification?: string;
  parent_department_id?: number;
  department_head_id?: string;
  contact_phone?: string;
  contact_email?: string;
  description?: string;
  created_by?: string;
}

/** Mirrors `modules/admin/models.Installation` — the single row describing
 * this backend's own facility identity. Fetched via GET /admin/installation
 * (auth-only, no privilege check — same rationale as /enums and
 * /admin/departments), cached in store/reference-store.ts. `currency_code`
 * is an ISO 4217 code (e.g. "KES", "USD") that `components/ui/price`
 * defaults to instead of a hardcoded "USD" — every other field here is
 * read-only in the app; editing requires the admin module (not built yet). */
export interface Installation {
  id: number;
  schema_version: string;
  app_version: string;
  facility_name?: string;
  kmhfl_code?: string;
  county?: string;
  sub_county?: string;
  country?: string;
  currency_code?: string;
  installed_at: string;
  installed_by: string;
  extra: Record<string, unknown>;
}

// ─── Server health (GET /v1/admin/metrics/ws) ───────────────────────────────
// Mirrors pkg/metrics (Snapshot, Point) and pkg/cron (JobState).

/** `job_status` from /v1/enums — Go `enums.JobStatus`. */
export type JobStatus = "idle" | "running" | "failed" | "stopped";

/** Mirrors `pkg/cron.JobState`. */
export interface JobState {
  name: string;
  status: JobStatus;
  interval_ms: number;
  last_started?: string;
  last_finished?: string;
  last_duration_ms: number;
  next_run?: string;
  last_error?: string;
  runs: number;
  failures: number;
  consecutive_failures: number;
}

/** The machine, not just the server process. */
export interface HostStats {
  cpu_pct: number;
  cores: number;
  mem_used: number;
  mem_total: number;
  disk_used: number;
  disk_total: number;
  load1: number;
}

export interface ProcessStats {
  /** Share of the whole machine (all cores). */
  cpu_pct: number;
  rss: number;
  heap: number;
  goroutines: number;
  open_fds: number;
  max_fds: number;
  started_at: string;
}

export interface SlowTable {
  table: string;
  op: string;
  p95_ms: number;
  count: number;
}

export interface DatabaseStats {
  up: boolean;
  open: number;
  in_use: number;
  idle: number;
  max_open: number;
  wait_count: number;
  wait_ms: number;
  query_p95_ms: number;
  slow_tables?: SlowTable[];
}

export interface SlowRoute {
  method: string;
  route: string;
  p95_ms: number;
  count: number;
  errors: number;
}

export interface HttpStats {
  rpm: number;
  error_pct: number;
  p95_ms: number;
  slow_routes?: SlowRoute[];
}

/** Mirrors `pkg/metrics.Snapshot` — one `tick` frame's data. */
export interface SystemSnapshot {
  t: string;
  host: HostStats;
  process: ProcessStats;
  database: DatabaseStats;
  http: HttpStats;
}

/** Mirrors `pkg/metrics.Point` — one sample of chart history. */
export interface SystemPoint {
  t: string;
  cpu: number;
  mem: number;
  rpm: number;
  p95: number;
}

/** One reading in admin-store's live series — `time` in ms, as the live
 * charts take it. */
export interface LiveSample {
  time: number;
  cpu: number;
  mem: number;
  rpm: number;
  p95: number;
}

/** Frames on the admin metrics socket. */
export type MetricsFrame =
  | {
      type: "snapshot";
      data: SystemSnapshot & { history: SystemPoint[]; jobs: JobState[] };
    }
  | { type: "tick"; data: SystemSnapshot; point?: SystemPoint }
  | { type: "job"; data: JobState };

// ─── Directory (users, roles, privileges, departments) ──────────────────────

/** GET /admin/users rows — `User` plus the person's name, email and photo. */
export type UserWithPerson = User & {
  given_name: string;
  family_name: string;
  email?: string;
  photo_url?: string;
  locked_until?: string;
  failed_login_attempts?: number;
};

export interface PrivilegeInfo {
  privilege: string;
  description: string;
  module: string;
}

export interface PrivilegePolicy {
  name: string;
  description: string;
  modules?: string[];
  privileges: string[];
}

export interface PrivilegeCatalog {
  privileges: PrivilegeInfo[];
  policies: PrivilegePolicy[];
}

export interface CreateUserWithPersonRequest {
  given_name: string;
  family_name: string;
  salutation?: string;
  sex: string;
  email: string;
  primary_phone?: string;
  username: string;
  password: string;
  role_id: number;
  department_id?: number;
}

export interface UpdateUserRequest {
  username?: string;
  role_id?: number;
  department_id?: number;
  given_name?: string;
  family_name?: string;
  salutation?: string;
  sex?: string;
  email?: string;
  primary_phone?: string;
}

export interface RoleRequest {
  name?: string;
  group?: string;
  description?: string;
}

export interface DepartmentRequest {
  name?: string;
  code?: string;
  department_group?: string;
  classification?: string;
  contact_phone?: string;
  contact_email?: string;
  description?: string;
  display_order?: number;
  is_active?: boolean;
}

export interface UpdateInstallationRequest {
  facility_name?: string;
  kmhfl_code?: string;
  county?: string;
  sub_county?: string;
  country?: string;
  currency_code?: string;
}
