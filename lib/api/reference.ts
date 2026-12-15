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
 * to docs/architecture.md's usual "one file per backend module" convention. All of
 * these exist purely to serve the same frontend concern (preload reference/
 * lookup data once at boot, use it everywhere via store/reference-store.ts),
 * and none of these modules has any other frontend-facing surface yet worth
 * its own file. See docs/architecture.md's "API layer" section.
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

// ── Reference data writes (Admin → Reference data) ──
// One generic shape per kind: POST to create, PUT /:id to edit, DELETE
// /:id to retire. Paths per kind live in REFERENCE_PATHS.

export type ReferenceKind =
  | "encounter-types"
  | "encounter-roles"
  | "attribute-types"
  | "relationship-types";

export const REFERENCE_PATHS: Record<ReferenceKind, string> = {
  "encounter-types": "/v1/encounters/types",
  "encounter-roles": "/v1/encounters/roles",
  "attribute-types": "/v1/persons/attribute-types",
  "relationship-types": "/v1/persons/relationship-types",
};

export interface EncounterRole {
  id: number;
  name: string;
  retired: boolean;
}

export async function listEncounterRoles(client: HttpClient): Promise<ListResponse<EncounterRole>> {
  return client.get("/v1/encounters/roles", { params: { per_page: 100 } });
}

export async function createReference(
  client: HttpClient,
  kind: ReferenceKind,
  body: Record<string, unknown>,
): Promise<unknown> {
  return client.post(REFERENCE_PATHS[kind], body);
}

export async function updateReference(
  client: HttpClient,
  kind: ReferenceKind,
  id: number,
  body: Record<string, unknown>,
): Promise<unknown> {
  return client.put(`${REFERENCE_PATHS[kind]}/${id}`, body);
}

export async function retireReference(client: HttpClient, kind: ReferenceKind, id: number): Promise<void> {
  await client.delete(`${REFERENCE_PATHS[kind]}/${id}`);
}

// ── Concept dictionary admin ──

export interface GatewayConfig {
  base_url: string;
  hospital_id: string;
  api_key_set: boolean;
  restart_required?: boolean;
  note?: string;
}

export async function getGatewayConfig(client: HttpClient): Promise<GatewayConfig> {
  return client.get("/v1/concepts/gateway/config");
}

export async function updateGatewayConfig(
  client: HttpClient,
  body: { base_url: string; hospital_id: string; api_key?: string },
): Promise<GatewayConfig> {
  return client.put("/v1/concepts/gateway/config", body);
}

/** The eleven bundle collections, in the FK-safe order the server needs
 * them applied (classes/datatypes/sources → concepts/terms → names… → maps). */
export const SEED_COLLECTIONS = [
  "classes",
  "datatypes",
  "reference-sources",
  "concepts",
  "reference-terms",
  "names",
  "descriptions",
  "numerics",
  "answers",
  "sets",
  "reference-maps",
] as const;

export async function seedCollection(
  client: HttpClient,
  collection: (typeof SEED_COLLECTIONS)[number],
  rows: unknown[],
): Promise<{ upserted: number; skipped?: string[] }> {
  return client.post(`/v1/concepts/seed/${collection}`, { rows });
}
