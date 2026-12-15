import type { VisitStatus } from "./enums";

/** Mirrors `modules/visits/models.VisitType` exactly. Fetched via
 * GET /visits/types, cached in store/reference-store.ts. */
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

/** POST /visits body — mirrors `models.CreateVisitRequest`. `visit_type_id:
 * 0` safely means "use default" server-side. `payment_type` must be
 * stripped when blank like `blood_group` (see `lib/forms.ts`'s
 * `stripBlank`). `department_id` here is the same choice that drives
 * `POST /patients/:id/queue` and `POST /visits/:id/encounters`. */
export interface CreateVisitRequest {
  patient_id: string;
  visit_type_id: number;
  payment_type: string;
  department_id?: number;
}

/** PUT /visits/:id body — mirrors `updateVisitRequest` (PATCH-style).
 * Changing `visit_type_id` re-derives `care_setting` server-side.
 * `patient_id` is omitted (not re-assignable); `status` is only ever
 * honored as an active→closed transition (see `Repo.UpdateVisit`, backend). */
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

/** POST /encounters/:id/diagnoses body — mirrors
 * `modules/visits/models.CreateEncounterDiagnosisRequest`. Exactly one of
 * `diagnosis_concept_uuid`/`diagnosis_non_coded` must be set (enforced by
 * the form, mirroring the backend's own check), same coded-or-free-text
 * pair as clinical's allergies/conditions. */
export interface CreateEncounterDiagnosisRequest {
  diagnosis_concept_uuid?: string;
  diagnosis_non_coded?: string;
  certainty?: string;
  rank?: string;
  severity?: string;
}

/** PUT /diagnoses/:id body — mirrors `models.UpdateEncounterDiagnosisRequest`
 * (PATCH-style). Reclassifying the condition/rank/severity isn't supported
 * — only certainty (provisional → confirmed) changes after the fact. */
export interface UpdateEncounterDiagnosisRequest {
  certainty?: string;
}

/** GET /patients/:id/diagnoses row, and the response of POST
 * /encounters/:id/diagnoses and PUT /diagnoses/:id — mirrors
 * `models.EncounterDiagnosisEntry`, the diagnosis concept already resolved
 * to a name. */
export interface EncounterDiagnosisEntry {
  id: number;
  encounter_id: number;
  patient_id: string;
  diagnosis_concept_uuid?: string;
  diagnosis_name?: string;
  diagnosis_non_coded?: string;
  certainty: string;
  rank: string;
  severity?: string;
  diagnosed_by?: string;
  diagnosed_at: string;
  created_at: string;
}

export type AppointmentStatus =
  | "scheduled"
  | "rescheduled"
  | "ongoing"
  | "completed"
  | "cancelled";

/** Mirrors `visits/models.Appointment` — one booking in a department's
 * diary. Derived from the visits module (backend has no separate
 * appointments module); check-in opens the visit. */
export interface Appointment {
  id: number;
  patient_id: string;
  department_id: number;
  staff_id?: string;
  scheduled_at: string;
  duration_mins: number;
  status: AppointmentStatus;
  booking_origin?: string;
  created_at: string;
  created_by?: string;
}

export interface CreateAppointmentRequest {
  patient_id: string;
  department_id: number;
  staff_id?: string;
  scheduled_at: string;
  duration_mins?: number;
  booking_origin?: string;
}

export interface UpdateAppointmentRequest {
  department_id?: number;
  staff_id?: string;
  scheduled_at?: string;
  duration_mins?: number;
  status?: "cancelled" | "completed";
}
