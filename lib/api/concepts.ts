import type { HttpClient, QueryParams } from "./http-client";
import type { ListResponse } from "@/types/api";
import type { ConceptSetMember, ConceptListItem, ConceptClass } from "@/types/concepts";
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

/** GET /concepts — browse/search the whole concept dictionary by name
 * (`params.query`), optionally scoped to one class (`params.class_id`) —
 * the live-typeahead counterpart to listConceptSetMembers's fixed-set
 * lookup, for fields where the concept space is too large to preload
 * (e.g. "Condition"). */
export async function listConcepts(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<ConceptListItem>> {
  return client.get("/v1/concepts", { params });
}

/** GET /concepts/classes — the concept_classes catalog, used to resolve a
 * class name (e.g. "Diagnosis") to its id once so a search can be scoped
 * to it via listConcepts's class_id filter. */
export async function listConceptClasses(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<ConceptClass>> {
  return client.get("/v1/concepts/classes", { params });
}
