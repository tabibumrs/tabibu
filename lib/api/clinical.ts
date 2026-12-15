import type { HttpClient, QueryParams } from "./http-client";
import type { ListResponse, DataResponse } from "@/types/api";
import type {
  RecordVitalsRequest,
  VitalsEntry,
  VitalsResult,
  RecordAllergyRequest,
  UpdateAllergyRequest,
  AllergyEntry,
  CreatePatientConditionRequest,
  UpdatePatientConditionRequest,
  PatientConditionEntry,
  ClinicalDocumentEntry,
  CreateClinicalDocumentRequest,
  UpdateClinicalDocumentRequest,
} from "@/types/clinical";
export type { HttpClient } from "./http-client";

/** GET /vitals — `params` is a bare `QueryParams` bag, same reasoning as
 * `lib/api/patients.ts`'s `listPatients`: the backend declares its own
 * accepted filters via `options.filters`. Unlike most list endpoints
 * though, callers here are expected to explicitly pass `{patient_id}` —
 * there's no meaningful "all vitals, unscoped" view in the UI, so this is
 * one of the few places the frontend hardcodes which filter to send. */
export async function listVitals(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<VitalsEntry>> {
  return client.get("/v1/vitals", { params });
}

/** POST /encounters/:id/vitals — journey §2a step 3, records one
 * vitals-taking event (an obs-group) against an already-created encounter. */
export async function recordVitals(
  client: HttpClient,
  encounterId: number,
  body: RecordVitalsRequest,
): Promise<VitalsResult> {
  return client.post(`/v1/encounters/${encounterId}/vitals`, body);
}

/** GET /patients/:id/allergies — one patient's own allergy list, most-recent
 * first. Always patient-scoped, unlike listVitals's optional patient_id. */
export async function listAllergies(
  client: HttpClient,
  patientId: string,
  params?: QueryParams,
): Promise<ListResponse<AllergyEntry>> {
  return client.get(`/v1/patients/${patientId}/allergies`, { params });
}

/** POST /patients/:id/allergies — records one allergy entry. */
export async function recordAllergy(
  client: HttpClient,
  patientId: string,
  body: RecordAllergyRequest,
): Promise<AllergyEntry> {
  return client.post(`/v1/patients/${patientId}/allergies`, body);
}

/** PUT /allergies/:id — clinical_status/severity/comment only; the
 * allergen/reaction/category are void-and-re-record, not editable in place. */
export async function updateAllergy(
  client: HttpClient,
  id: number,
  body: UpdateAllergyRequest,
): Promise<DataResponse<AllergyEntry>> {
  return client.put(`/v1/allergies/${id}`, body);
}

/** DELETE /allergies/:id — soft delete, optional `?reason=`. */
export async function voidAllergy(
  client: HttpClient,
  id: number,
  reason?: string,
): Promise<void> {
  return client.delete(`/v1/allergies/${id}`, {
    params: reason ? { reason } : undefined,
  });
}

/** GET /patients/:id/conditions — one patient's own condition list,
 * most-recent first. */
export async function listConditions(
  client: HttpClient,
  patientId: string,
  params?: QueryParams,
): Promise<ListResponse<PatientConditionEntry>> {
  return client.get(`/v1/patients/${patientId}/conditions`, { params });
}

/** POST /patients/:id/conditions — records one condition entry. */
export async function recordCondition(
  client: HttpClient,
  patientId: string,
  body: CreatePatientConditionRequest,
): Promise<PatientConditionEntry> {
  return client.post(`/v1/patients/${patientId}/conditions`, body);
}

/** PUT /conditions/:id — clinical_status/end_date/additional_detail only;
 * the condition/category/laterality are void-and-re-record, not editable
 * in place. */
export async function updateCondition(
  client: HttpClient,
  id: number,
  body: UpdatePatientConditionRequest,
): Promise<DataResponse<PatientConditionEntry>> {
  return client.put(`/v1/conditions/${id}`, body);
}

/** DELETE /conditions/:id — soft delete. */
export async function voidCondition(
  client: HttpClient,
  id: number,
): Promise<void> {
  return client.delete(`/v1/conditions/${id}`);
}

// ── Clinical documents ──

export async function listDocuments(
  client: HttpClient,
  patientId: string,
  params?: QueryParams,
): Promise<ListResponse<ClinicalDocumentEntry>> {
  return client.get(`/v1/patients/${patientId}/documents`, { params });
}

export async function getDocument(client: HttpClient, id: number): Promise<ClinicalDocumentEntry> {
  const res = await client.get<{ data: ClinicalDocumentEntry }>(`/v1/documents/${id}`);
  return res.data;
}

/** POST /patients/:id/documents — returns the bare entry (201). */
export async function createDocument(
  client: HttpClient,
  patientId: string,
  body: CreateClinicalDocumentRequest,
): Promise<ClinicalDocumentEntry> {
  return client.post(`/v1/patients/${patientId}/documents`, body);
}

export async function updateDocument(
  client: HttpClient,
  id: number,
  body: UpdateClinicalDocumentRequest,
): Promise<ClinicalDocumentEntry> {
  const res = await client.put<{ data: ClinicalDocumentEntry }>(`/v1/documents/${id}`, body);
  return res.data;
}

export async function voidDocument(client: HttpClient, id: number, reason?: string): Promise<void> {
  await client.delete(`/v1/documents/${id}`, { params: { reason } });
}
