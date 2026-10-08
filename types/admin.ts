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
