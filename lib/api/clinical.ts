import type { HttpClient, QueryParams } from "./http-client";
import type { ListResponse } from "@/types/api";
import type { VitalsEntry } from "@/types/clinical";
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
