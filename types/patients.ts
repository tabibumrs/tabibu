import type { Person } from "@/types/persons";
import type { Sex, Priority } from "@/types/enums";
/** POST /patients body — mirrors `modules/patients/models.RegisterRequest`.
 * given_name/family_name/sex are backend-required (enforced via DynamicForm
 * `config`, not this type). `blood_group` must be stripped when blank
 * before sending — its enum unmarshaler rejects `""` (see `lib/forms.ts`'s
 * `stripBlank`). */
export interface RegisterPatientRequest {
  given_name: string;
  middle_name: string;
  family_name: string;
  salutation: string;
  sex: Sex | "";
  birthdate: string;
  birthdate_estimated: boolean;
  blood_group: string;
  allergy_status: string;
  primary_phone: string;
  alt_phone: string;
  email: string;
}

/** PUT /patients/:id body — mirrors `updatePatientRequest`, PATCH-style
 * (absent key = untouched), hence `Partial<>` of `RegisterPatientRequest`.
 * Only send changed keys (see `lib/forms.ts`'s `diff`). Superset of
 * `PUT /persons/:id` with the correct ACL check — the one edit endpoint
 * this app uses for patient/person demographics. */
export type UpdatePatientRequest = Partial<RegisterPatientRequest>;

/** POST /patients response (also GET /patients/:id) — mirrors
 * `modules/patients/models.Patient`. `id` and `person.id` are always the
 * same value (the backend creates both rows under one generated uuid, see
 * `repo.Register`). */
export interface Patient {
  id: string;
  allergy_status: string;
  created_at: string;
  voided: boolean;
  blood_group?: string;
  created_by?: string;
  voided_by?: string;
  date_voided?: string;
  void_reason?: string;
  person: Person;
}

/** Seeded catalog row — mirrors `models.PatientIdentifierType`. Fetched via
 * GET /patients/identifier-types, cached in store/reference-store.ts. */
export interface PatientIdentifierType {
  id: number;
  name: string;
  required: boolean;
  retired: boolean;
  description?: string;
  system_uri?: string;
  format_regex?: string;
}

/** POST /patients/:id/identifiers body — mirrors `createIdentifierRequest`
 * (`identifier_handlers.go`). `identifier_type` must be one of the seeded
 * `PatientIdentifierType.name` values ("National ID"/"Passport"/"Birth
 * Certificate"). */
export interface CreateIdentifierRequest {
  identifier_type: string;
  identifier: string;
  preferred: boolean;
}

/** PUT /patients/:id/identifiers/:identifierId body — mirrors
 * `updateIdentifierRequest` (PATCH-style). Same field set as
 * `CreateIdentifierRequest`, so expressed as `Partial<>`. */
export type UpdateIdentifierRequest = Partial<CreateIdentifierRequest>;

/** Mirrors `models.PatientIdentifier`. */
export interface PatientIdentifier {
  id: number;
  patient_id: string;
  identifier_type_id: number;
  identifier: string;
  preferred: boolean;
  voided: boolean;
  issuing_country?: string;
  expiry?: string;
}

/** POST /patients/:id/queue body — mirrors `createQueueEntryRequest`.
 * `service` defaults to "triage", `priority` to `not_urgent`.
 * `department_id` comes from the visit step's department select — the same
 * choice also drives `POST /visits` and `POST /visits/:id/encounters`. */
export interface CreateQueueEntryRequest {
  visit_id: number;
  service: string;
  priority: Priority;
  department_id?: number;
}

/** PUT /patients/:id/queue/:queueId body — mirrors `updateQueueEntryRequest`
 * (PATCH-style). Covers journey §2c's deferred triage-priority
 * re-assignment, plus department/service re-routing. `visit_id` isn't
 * re-assignable, so it's omitted rather than left optional-but-meaningless. */
export type UpdateQueueEntryRequest = Partial<
  Omit<CreateQueueEntryRequest, "visit_id">
>;

/** Mirrors `models.PatientQueue` — the response of POST /patients/:id/queue. */
export interface PatientQueueEntry {
  id: number;
  visit_id: number;
  patient_id: string;
  service: string;
  priority: Priority;
  created_at: string;
  department_id?: number;
  rank?: number;
  ticket_number?: string;
  expires_at?: string;
}
