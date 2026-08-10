import type { VisitStatus } from "./enums";

/**
 * Mirrors the backend's `modules/visits/models.VisitType` struct exactly
 * (`Backend/tabibu-server/modules/visits/models/models.go`) — id/name/
 * description/care_setting/retired, nothing more. Fetched via
 * `GET /visits/types`, cached in `store/reference-store.ts`.
 */
export interface VisitType {
  id: number;
  name: string;
  description?: string;
  care_setting: string;
  retired: boolean;
}

/** Mirrors `modules/visits/models.EncounterType` exactly — id/name/
 * description/retired, nothing more. Fetched via GET /encounters/types,
 * cached in store/reference-store.ts. */
export interface EncounterType {
  id: number;
  name: string;
  description?: string;
  retired: boolean;
}

/** POST /visits body — mirrors `modules/visits/models.CreateVisitRequest`.
 * `visit_type_id: 0` (a plain int, no custom unmarshaler) safely means
 * "use the default" server-side. `payment_type`, like `blood_group` on
 * `RegisterPatientRequest`, must be stripped from the wire payload when
 * blank — its custom enum unmarshaler rejects `""` (see `lib/forms.ts`'s
 * `stripBlank`). `department_id` is collected on the visit step's
 * department select, driving `POST /patients/:id/queue` and
 * `POST /visits/:id/encounters`'s `department_id` too — one choice routes
 * all three. */
export interface CreateVisitRequest {
  patient_id: string;
  visit_type_id: number;
  payment_type: string;
  department_id?: number;
}

/** PUT /visits/:id body — mirrors `updateVisitRequest` (PATCH-style). If
 * `visit_type_id` changes, `care_setting` is re-derived server-side from
 * the newly-resolved visit type. `patient_id` isn't re-assignable, so it's
 * omitted rather than left optional-but-meaningless. `status` is only ever
 * honored as an active→closed transition server-side — see
 * `Repo.UpdateVisit`'s own doc comment (backend). */
export type UpdateVisitRequest = Partial<Omit<CreateVisitRequest, "patient_id">> & {
  status?: VisitStatus;
};

/** POST /visits response (also GET /visits/:id) — mirrors `models.Visit`. */
export interface Visit {
  id: number;
  patient_id: string;
  visit_type_id: number;
  care_setting: string;
  status: string;
  date_started: string;
  created_at: string;
  voided: boolean;
  department_id?: number;
  payment_type?: string;
  date_stopped?: string;
  created_by?: string;
  voided_by?: string;
  date_voided?: string;
  void_reason?: string;
}

/** POST /visits/:id/encounters body — mirrors `models.CreateEncounterRequest`.
 * `chief_complaint`/`summary` are plain string pointers (no custom
 * unmarshaler), so `""` is safe to send unlike the enum-backed fields
 * above — no stripping needed for these two. */
export interface CreateEncounterRequest {
  encounter_type_id: number;
  chief_complaint: string;
  summary: string;
  department_id?: number;
  station_id?: number;
}

/** PUT /encounters/:id body — mirrors `updateEncounterRequest`
 * (PATCH-style). Same field set as `CreateEncounterRequest`, so expressed
 * as `Partial<>`. */
export type UpdateEncounterRequest = Partial<CreateEncounterRequest>;

/** Mirrors `models.Encounter` — the response of POST /visits/:id/encounters. */
export interface Encounter {
  id: number;
  visit_id: number;
  patient_id: string;
  encounter_type_id: number;
  status: string;
  encounter_datetime: string;
  created_at: string;
  voided: boolean;
  department_id?: number;
  station_id?: number;
  ended_at?: string;
  chief_complaint?: string;
  summary?: string;
  created_by?: string;
  voided_by?: string;
  date_voided?: string;
  void_reason?: string;
}
