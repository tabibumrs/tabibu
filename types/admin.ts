import type { Person } from "@/types/persons";
/**
 * A saved sign-in identity: one backend install + one account on it. Replaces
 * the old seeded "persona" concept (lib/auth/personas.ts, deleted) now that
 * the app only signs in against real, per-hospital backend installs.
 *
 * No `department` field — the rail's default modules are derived directly
 * from `privileges` via CASL (see store/session-store.ts `applyProfile`),
 * not from any department-to-modules preset. See design.md / the auth
 * refactor plan for why: the backend has no department-to-modules concept,
 * only per-module privilege strings.
 */
export type Profile = {
  /** Stable id for this saved profile — see profileId() in lib/auth/profile.ts. */
  readonly id: string;
  /** Normalized backend base URL this profile authenticates against. */
  readonly backendUrl: string;
  /** Human label for the install, e.g. "clinic-a.tabibu.app". */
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
