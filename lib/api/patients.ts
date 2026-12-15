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

/** GET /patients — the registry list. `params` is a bare `QueryParams` bag,
 * not a hand-maintained type — the backend self-declares its filter catalog
 * via `options.filters`/`options.sort_fields` (cached as `listOptions` in
 * `store/patients-store.ts`), so no type here needs updating per new filter.
 * An unrecognized key is ignored server-side, not rejected. */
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

/** PUT /patients/:id. Only send changed keys (see `lib/forms.ts`'s `diff`);
 * backend nil-skips the rest. Response is wrapped (`{data, meta}`) unlike
 * `POST /patients`'s bare object — unwrapped here so every caller of this
 * file gets a plain `Patient` regardless of which call produced it. */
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

/** GET /patients/queue — serves both "everyone queued" (no params) and
 * "one patient's queue history" (`{patient_id}`); same self-declared
 * filter-catalog shape as `listPatients` above. */
export async function listQueue(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<PatientQueueEntry>> {
  return client.get("/v1/patients/queue", { params });
}

/** DELETE /patients/:id?reason= — soft delete (void). */
export async function voidPatient(
  client: HttpClient,
  id: string,
  reason?: string,
): Promise<void> {
  await client.delete(`/v1/patients/${id}`, { params: { reason } });
}
