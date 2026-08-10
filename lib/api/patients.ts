import type { HttpClient, QueryParams } from "./http-client";
import type { DataResponse, ListResponse } from "@/types/api";
import type {
  Patient,
  RegisterPatientRequest,
  UpdatePatientRequest,
  PatientIdentifier,
  CreateIdentifierRequest,
  UpdateIdentifierRequest,
  PatientQueueEntry,
  CreateQueueEntryRequest,
  UpdateQueueEntryRequest,
} from "@/types/patients";
export type { HttpClient } from "./http-client";

/** GET /patients — the registry list. `params` is deliberately a bare
 * `QueryParams` bag, not a hand-maintained field-by-field type — the
 * backend already declares exactly which keys this endpoint accepts via
 * its own `options.filters`/`options.sort_fields` (the previous
 * `GET /patients` response's `ListOptions`, cached as `listOptions` in
 * `store/patients-store.ts`), so the UI can build this object from that
 * catalog at render time instead of a type here needing a manual update
 * every time a filter is added server-side. An unrecognized/invalid key is
 * simply ignored by the backend, not rejected. */
export async function listPatients(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<Patient>> {
  return client.get("/v1/patients", { params });
}

/** GET /patients/:id — returns the full `{data, meta}` envelope (unlike
 * every other function in this file, which unwraps to the bare domain
 * type) since `meta.resource_table` is what a later per-record "restrict
 * access" action will key off. */
export async function getPatient(
  client: HttpClient,
  id: string,
): Promise<DataResponse<Patient>> {
  return client.get(`/v1/patients/${id}`);
}

/** POST /patients — journey §1b core registration. Creates the linked
 * Person + Patient rows in one call. */
export async function registerPatient(
  client: HttpClient,
  body: RegisterPatientRequest,
): Promise<Patient> {
  return client.post("/v1/patients", body);
}

/** PUT /patients/:id — edit-in-place once a patient already exists. Only
 * send keys that actually changed (see `lib/forms.ts`'s `diff`); the
 * backend nil-skips whatever's absent. Unlike `POST /patients`'s bare
 * object, the response is wrapped (`{data, meta}`) — unwrapped here so
 * every caller of this file always gets a plain `Patient` back regardless
 * of which call produced it. */
export async function updatePatient(
  client: HttpClient,
  id: string,
  body: UpdatePatientRequest,
): Promise<Patient> {
  const res = await client.put<{ data: Patient }>(`/v1/patients/${id}`, body);
  return res.data;
}

/** POST /patients/:id/identifiers — journey §1b ID number. */
export async function createIdentifier(
  client: HttpClient,
  patientId: string,
  body: CreateIdentifierRequest,
): Promise<PatientIdentifier> {
  return client.post(`/v1/patients/${patientId}/identifiers`, body);
}

/** PUT /patients/:id/identifiers/:identifierId — edit-in-place. */
export async function updateIdentifier(
  client: HttpClient,
  patientId: string,
  identifierId: number,
  body: UpdateIdentifierRequest,
): Promise<PatientIdentifier> {
  const res = await client.put<{ data: PatientIdentifier }>(
    `/v1/patients/${patientId}/identifiers/${identifierId}`,
    body,
  );
  return res.data;
}

/** POST /patients/:id/queue — journey §1d "Service Pre-Registration
 * ('Queue Check')". */
export async function createQueueEntry(
  client: HttpClient,
  patientId: string,
  body: CreateQueueEntryRequest,
): Promise<PatientQueueEntry> {
  return client.post(`/v1/patients/${patientId}/queue`, body);
}

/** PUT /patients/:id/queue/:queueId — journey §2c's deferred
 * triage-priority re-assignment, plus department/service re-routing. */
export async function updateQueueEntry(
  client: HttpClient,
  patientId: string,
  queueId: number,
  body: UpdateQueueEntryRequest,
): Promise<PatientQueueEntry> {
  const res = await client.put<{ data: PatientQueueEntry }>(
    `/v1/patients/${patientId}/queue/${queueId}`,
    body,
  );
  return res.data;
}

/** GET /patients/queue — serves both "everyone currently queued" (no
 * params) and "one patient's own queue history" (`{patient_id}`), the same
 * "bare QueryParams bag, backend self-declares its filter catalog" shape as
 * `listPatients` above — callers pass `{patient_id, department_id, priority,
 * ...}` explicitly. */
export async function listQueue(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<PatientQueueEntry>> {
  return client.get("/v1/patients/queue", { params });
}
