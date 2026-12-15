import type { HttpClient, QueryParams } from "./http-client";
import type { ListResponse } from "@/types/api";
import type {
  Visit,
  CreateVisitRequest,
  UpdateVisitRequest,
  Encounter,
  CreateEncounterRequest,
  UpdateEncounterRequest,
  EncounterDiagnosisEntry,
  CreateEncounterDiagnosisRequest,
  UpdateEncounterDiagnosisRequest,
  Appointment,
  CreateAppointmentRequest,
  UpdateAppointmentRequest,
} from "@/types/visits";
export type { HttpClient } from "./http-client";

/** GET /visits — `params` is a bare `QueryParams` bag, same reasoning as
 * `lib/api/patients.ts`'s `listPatients`: the backend declares its own
 * accepted filters (`?patient_id=`, `?patient_query=`, `?status=`, etc. —
 * see `models.ListVisitsFilterOptions`) via `options.filters`. Callers that
 * want one patient's visits pass `{patient_id: id}` explicitly. */
export async function listVisits(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<Visit>> {
  return client.get("/v1/visits", { params });
}

/** POST /visits — journey §1d, starts the visit. */
export async function createVisit(
  client: HttpClient,
  body: CreateVisitRequest,
): Promise<Visit> {
  return client.post("/v1/visits", body);
}

/** PUT /visits/:id — edit-in-place. Only send keys that actually changed
 * (see `lib/forms.ts`'s `diff`). Response is wrapped (`{data, meta}`) —
 * unwrapped here so callers always get a plain `Visit`. */
export async function updateVisit(
  client: HttpClient,
  id: number,
  body: UpdateVisitRequest,
): Promise<Visit> {
  const res = await client.put<{ data: Visit }>(`/v1/visits/${id}`, body);
  return res.data;
}

/** GET /encounters — `params` is a bare `QueryParams` bag, same convention
 * as `listVisits` above (backend declares its own accepted filters, see
 * `models.ListEncountersFilterOptions`). Callers that want one patient's
 * encounters pass `{patient_id: id}` explicitly. */
export async function listEncounters(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<Encounter>> {
  return client.get("/v1/encounters", { params });
}

/** POST /visits/:id/encounters — starts a (typically Triage) encounter on
 * the visit, once per visit. */
export async function createEncounter(
  client: HttpClient,
  visitId: number,
  body: CreateEncounterRequest,
): Promise<Encounter> {
  return client.post(`/v1/visits/${visitId}/encounters`, body);
}

/** PUT /encounters/:id — edit-in-place. */
export async function updateEncounter(
  client: HttpClient,
  id: number,
  body: UpdateEncounterRequest,
): Promise<Encounter> {
  const res = await client.put<{ data: Encounter }>(`/v1/encounters/${id}`, body);
  return res.data;
}

/** GET /patients/:id/diagnoses — one patient's own diagnoses across every
 * encounter, most-recent first. Unlike listEncounterDiagnoses below, this
 * is patient-scoped and paginated. */
export async function listPatientDiagnoses(
  client: HttpClient,
  patientId: string,
  params?: QueryParams,
): Promise<ListResponse<EncounterDiagnosisEntry>> {
  return client.get(`/v1/patients/${patientId}/diagnoses`, { params });
}

/** POST /encounters/:id/diagnoses — records one diagnosis against an
 * already-created encounter. */
export async function createEncounterDiagnosis(
  client: HttpClient,
  encounterId: number,
  body: CreateEncounterDiagnosisRequest,
): Promise<EncounterDiagnosisEntry> {
  return client.post(`/v1/encounters/${encounterId}/diagnoses`, body);
}

/** PUT /diagnoses/:id — certainty only; the condition/rank/severity are
 * void-and-re-record, not editable in place. */
export async function updateEncounterDiagnosis(
  client: HttpClient,
  id: number,
  body: UpdateEncounterDiagnosisRequest,
): Promise<EncounterDiagnosisEntry> {
  const res = await client.put<{ data: EncounterDiagnosisEntry }>(
    `/v1/diagnoses/${id}`,
    body,
  );
  return res.data;
}

/** DELETE /diagnoses/:id — soft delete. */
export async function voidEncounterDiagnosis(
  client: HttpClient,
  id: number,
): Promise<void> {
  return client.delete(`/v1/diagnoses/${id}`);
}

/** GET /appointments — `{from, to}` bound the calendar's visible range;
 * `include=patient` brings each patient's demographics along. */
export async function listAppointments(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<Appointment>> {
  return client.get("/v1/appointments/", { params });
}

export async function getAppointment(
  client: HttpClient,
  id: number,
): Promise<Appointment> {
  const res = await client.get<{ data: Appointment }>(`/v1/appointments/${id}`);
  return res.data;
}

export async function createAppointment(
  client: HttpClient,
  body: CreateAppointmentRequest,
): Promise<Appointment> {
  const res = await client.post<{ data: Appointment }>("/v1/appointments/", body);
  return res.data;
}

/** PUT /appointments/:id — reschedule (a new scheduled_at), reassign, or
 * close as cancelled/completed. */
export async function updateAppointment(
  client: HttpClient,
  id: number,
  body: UpdateAppointmentRequest,
): Promise<Appointment> {
  const res = await client.put<{ data: Appointment }>(`/v1/appointments/${id}`, body);
  return res.data;
}

/** POST /appointments/:id/check-in — the patient arrived: the appointment
 * goes ongoing and a visit opens (or the active one is reused). */
export async function checkInAppointment(
  client: HttpClient,
  id: number,
): Promise<{ appointment: Appointment; visit: Visit }> {
  const res = await client.post<{ data: { appointment: Appointment; visit: Visit } }>(
    `/v1/appointments/${id}/check-in`,
  );
  return res.data;
}
