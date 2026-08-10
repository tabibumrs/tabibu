import type { HttpClient, QueryParams } from "./http-client";
import type { ListResponse } from "@/types/api";
import type { ConceptSetMember } from "@/types/concepts";
export type { HttpClient } from "./http-client";

/** GET /concepts/sets/:uuid/members — the current members of a concept set
 * (e.g. the "Vital Signs" set), so a caller can discover what's recordable
 * at request time instead of hardcoding the member list. `params` is a bare
 * `QueryParams` bag, same convention as every other list-backed api file. */
export async function listConceptSetMembers(
  client: HttpClient,
  uuid: string,
  params?: QueryParams,
): Promise<ListResponse<ConceptSetMember>> {
  return client.get(`/v1/concepts/sets/${uuid}/members`, { params });
}
