import type { HttpClient } from "./http-client";
import type {
  Visit,
  CreateVisitRequest,
  UpdateVisitRequest,
  Encounter,
  CreateEncounterRequest,
  UpdateEncounterRequest,
} from "@/types/visits";
export type { HttpClient } from "./http-client";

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
