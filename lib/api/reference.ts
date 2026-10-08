import type { HttpClient } from "./http-client";
import type { ListResponse } from "@/types/api";
import type { VisitType, EncounterType } from "@/types/visits";
import type { PatientIdentifierType } from "@/types/patients";
import type { PersonAttributeType, RelationshipType } from "@/types/persons";
import type { Department, Installation } from "@/types/admin";
export type { HttpClient } from "./http-client";

/**
 * Bundles endpoints from four backend modules (admin's `/enums` and
 * `/admin/departments`, visits' `/visits/types` and `/encounters/types`,
 * patients' `/patients/identifier-types`, persons' `/persons/attribute-types`
 * and `/persons/relationship-types`) into one file — a deliberate exception
 * to design.md's usual "one file per backend module" convention. All of
 * these exist purely to serve the same frontend concern (preload reference/
 * lookup data once at boot, use it everywhere via store/reference-store.ts),
 * and none of these modules has any other frontend-facing surface yet worth
 * its own file. See design.md's "API layer" section.
 */

export async function listEnums(
  client: HttpClient,
): Promise<Record<string, string[]>> {
  return client.get("/v1/enums");
}

export async function listVisitTypes(
  client: HttpClient,
): Promise<ListResponse<VisitType>> {
  return client.get("/v1/visits/types");
}

export async function listIdentifierTypes(
  client: HttpClient,
): Promise<ListResponse<PatientIdentifierType>> {
  return client.get("/v1/patients/identifier-types");
}

export async function listAttributeTypes(
  client: HttpClient,
): Promise<ListResponse<PersonAttributeType>> {
  return client.get("/v1/persons/attribute-types");
}

export async function listDepartments(
  client: HttpClient,
): Promise<ListResponse<Department>> {
  return client.get("/v1/admin/departments");
}

export async function listEncounterTypes(
  client: HttpClient,
): Promise<ListResponse<EncounterType>> {
  return client.get("/v1/encounters/types");
}

export async function listRelationshipTypes(
  client: HttpClient,
): Promise<ListResponse<RelationshipType>> {
  return client.get("/v1/persons/relationship-types");
}

export async function getInstallation(client: HttpClient): Promise<Installation> {
  const res = await client.get<{ data: Installation }>("/v1/admin/installation");
  return res.data;
}
