import type { HttpClient, QueryParams } from "./http-client";
import type { DataResponse, ListResponse } from "@/types/api";
import type {
  PersonAddress,
  CreateAddressRequest,
  UpdateAddressRequest,
  NextOfKinRequest,
  NextOfKinResult,
  Relationship,
  RelationshipWithPerson,
  RelationshipDirection,
  UpdateRelationshipRequest,
  Person,
  CreatePersonRequest,
  UpdatePersonRequest,
  PersonAttribute,
  CreateAttributeRequest,
  UpdateAttributeRequest,
} from "@/types/persons";
export type { HttpClient } from "./http-client";

/** GET /persons — `params` is a bare `QueryParams` bag, not a hand-maintained
 * type — same convention as `lib/api/patients.ts`'s own `listPatients`. */
export async function listPersons(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<Person>> {
  return client.get("/v1/persons", { params });
}

/** GET /persons/:id — returns the full `{data, meta}` envelope, same
 * convention as `getPatient`. */
export async function getPerson(
  client: HttpClient,
  id: string,
): Promise<DataResponse<Person>> {
  return client.get(`/v1/persons/${id}`);
}

/** POST /persons — registers a standalone person. */
export async function createPerson(
  client: HttpClient,
  body: CreatePersonRequest,
): Promise<Person> {
  return client.post("/v1/persons", body);
}

/** DELETE /persons/:id. No `reason` param — `HttpClient.delete` doesn't
 * append `opts.params` to the URL (only `get` does; see
 * lib/api/http-client.ts), so accepting one here without a real query-string
 * builder would silently do nothing, same as `voidAllergy`'s already-broken
 * `reason` in clinical.ts. Not wired to any UI action yet either way — see
 * PersonDetailContent's own chrome-actions comment. */
export async function voidPerson(
  client: HttpClient,
  id: string,
): Promise<void> {
  return client.delete(`/v1/persons/${id}`);
}

/** GET /persons/:id/relationships?direction= — see
 * `RelationshipDirection`'s own doc comment. */
export async function listRelationships(
  client: HttpClient,
  personId: string,
  direction: RelationshipDirection,
  params?: QueryParams,
): Promise<ListResponse<RelationshipWithPerson>> {
  return client.get(`/v1/persons/${personId}/relationships`, {
    params: { ...params, direction },
  });
}

/** POST /persons/:id/address — journey §1b home address, all fields optional. */
export async function createAddress(
  client: HttpClient,
  personId: string,
  body: CreateAddressRequest,
): Promise<PersonAddress> {
  return client.post(`/v1/persons/${personId}/address`, body);
}

/** PUT /persons/:id/address/:addressId — edit-in-place; only send keys that
 * actually changed (see `lib/forms.ts`'s `diff`). Response is wrapped
 * (`{data, meta}`) — unwrapped here so callers always get a plain
 * `PersonAddress` regardless of which call produced it. */
export async function updateAddress(
  client: HttpClient,
  personId: string,
  addressId: number,
  body: UpdateAddressRequest,
): Promise<PersonAddress> {
  const res = await client.put<{ data: PersonAddress }>(
    `/v1/persons/${personId}/address/${addressId}`,
    body,
  );
  return res.data;
}

/** POST /persons/:id/next-of-kin — creates both the kin's own Person row
 * and a Relationship linking them, in one call. */
export async function createNextOfKin(
  client: HttpClient,
  personId: string,
  body: NextOfKinRequest,
): Promise<NextOfKinResult> {
  return client.post(`/v1/persons/${personId}/next-of-kin`, body);
}

/** PUT /persons/:id/next-of-kin/:relationshipId — only the Relationship's
 * own fields (currently just `is_emergency_contact`); the kin's own name/
 * phone go through `updatePerson` below (using
 * `NextOfKinResult.person.id`), not this route. */
export async function updateRelationship(
  client: HttpClient,
  personId: string,
  relationshipId: number,
  body: UpdateRelationshipRequest,
): Promise<Relationship> {
  const res = await client.put<{ data: Relationship }>(
    `/v1/persons/${personId}/next-of-kin/${relationshipId}`,
    body,
  );
  return res.data;
}

/** PUT /persons/:id — edit-in-place for a person who isn't a patient (e.g.
 * a next-of-kin's own row). Only send keys that actually changed. */
export async function updatePerson(
  client: HttpClient,
  id: string,
  body: UpdatePersonRequest,
): Promise<Person> {
  const res = await client.put<{ data: Person }>(`/v1/persons/${id}`, body);
  return res.data;
}

/** POST /persons/:id/attributes — generic EAV route, e.g.
 * `{attribute_type: "preferred_language", value: "sw"}`. */
export async function createAttribute(
  client: HttpClient,
  personId: string,
  body: CreateAttributeRequest,
): Promise<PersonAttribute> {
  return client.post(`/v1/persons/${personId}/attributes`, body);
}

/** PUT /persons/:id/attributes/:attributeId — only `value` is editable. */
export async function updateAttribute(
  client: HttpClient,
  personId: string,
  attributeId: number,
  body: UpdateAttributeRequest,
): Promise<PersonAttribute> {
  const res = await client.put<{ data: PersonAttribute }>(
    `/v1/persons/${personId}/attributes/${attributeId}`,
    body,
  );
  return res.data;
}
