import type { Sex } from "@/types/enums";

/** Mirrors the backend's `modules/persons/models.Person` struct exactly.
 * Most fields are `omitempty`, so they're frequently absent (not empty
 * strings) — marked optional here to match. */
export interface Person {
  id: string;
  sex: Sex;
  birthdate_estimated: boolean;
  dead: boolean;
  created_at: string;
  voided: boolean;
  salutation?: string;
  given_name?: string;
  middle_name?: string;
  family_name?: string;
  birthdate?: string;
  death_date?: string;
  cause_of_death?: number;
  primary_phone?: string;
  alt_phone?: string;
  email?: string;
  photo_url?: string;
  created_by?: string;
  updated_at?: string;
  updated_by?: string;
  voided_by?: string;
  date_voided?: string;
  void_reason?: string;
}

/** POST /persons body — mirrors `createPersonRequest`
 * (`person_handlers.go`). For registering a standalone person (not through
 * patient registration or next-of-kin creation, both of which have their
 * own dedicated routes). `birthdate` is "YYYY-MM-DD". */
export interface CreatePersonRequest {
  sex: Sex;
  given_name: string;
  family_name: string;
  salutation?: string;
  middle_name?: string;
  birthdate?: string;
  primary_phone?: string;
  alt_phone?: string;
  email?: string;
}

/** POST /persons/:id/address body — mirrors `createAddressRequest`
 * (`address_handlers.go`). All fields optional per the journey doc; always
 * sent fully-populated (empty strings, not missing keys) since this is a
 * DynamicForm model — callers strip blanks at the API boundary if needed. */
export interface CreateAddressRequest {
  preferred: boolean;
  address_line_1: string;
  address_line_2: string;
  village: string;
  sub_location: string;
  location: string;
  ward: string;
  sub_county: string;
  county: string;
  city: string;
  postal_code: string;
  country: string;
  latitude: number;
  longitude: number;
}

/** PUT /persons/:id/address/:addressId body — mirrors `updateAddressRequest`
 * (PATCH-style). Same field set as `CreateAddressRequest`, hence `Partial<>`
 * rather than a hand-duplicated list. */
export type UpdateAddressRequest = Partial<CreateAddressRequest>;

/** GET /persons/:id/address response shape — mirrors `models.PersonAddress`. */
export interface PersonAddress {
  id: number;
  person_id: string;
  preferred: boolean;
  country: string;
  voided: boolean;
  address_line_1?: string;
  address_line_2?: string;
  village?: string;
  sub_location?: string;
  location?: string;
  ward?: string;
  sub_county?: string;
  county?: string;
  city?: string;
  postal_code?: string;
  latitude?: number;
  longitude?: number;
}

/** POST /persons/:id/next-of-kin body — mirrors `models.NextOfKinRequest`;
 * creates both the kin's own Person row and a Relationship in one call.
 * `relationship_type_id` omitted defaults to the seeded "Next of Kin" type;
 * `sex` omitted defaults to "unknown" (supplying it sharpens dedup
 * matching in `MatchOrCreatePerson`). */
export interface NextOfKinRequest {
  given_name: string;
  family_name: string;
  primary_phone: string;
  is_emergency_contact: boolean;
  relationship_type_id?: number;
  sex?: Sex;
}

/** Mirrors `modules/persons/models.RelationshipType` exactly. Fetched via
 * GET /persons/relationship-types, cached in store/reference-store.ts. */
export interface RelationshipType {
  id: number;
  a_is_to_b: string;
  b_is_to_a: string;
  retired: boolean;
  description?: string;
}

export interface Relationship {
  id: number;
  person_a: string;
  person_b: string;
  relationship_type_id: number;
  is_emergency_contact: boolean;
  is_next_of_kin: boolean;
  voided: boolean;
}

/** GET /persons/:id/relationships response row — mirrors
 * `models.RelationshipWithPerson`: a Relationship plus whichever of
 * person_a/person_b isn't the one the caller asked about (see
 * `RelationshipDirection`'s own doc comment). */
export interface RelationshipWithPerson extends Relationship {
  other_person_id: string;
  other_given_name?: string;
  other_family_name?: string;
  other_photo_url?: string;
}

/** `"as_subject"` — this person's own next-of-kin (person_a = the person
 * you asked about). `"as_kin"` — relationships where this person is listed
 * as someone *else's* kin (person_b = the person you asked about). */
export type RelationshipDirection = "as_subject" | "as_kin";

/** Response of POST /persons/:id/next-of-kin — mirrors `models.NextOfKinResult`. */
export interface NextOfKinResult {
  person: Person;
  relationship: Relationship;
}

/** PUT /persons/:id/next-of-kin/:relationshipId body — mirrors
 * `updateRelationshipRequest`. Only relationship fields are editable here;
 * the kin's own name/phone go through `UpdatePersonRequest` via
 * `NextOfKinResult.person.id`. */
export type UpdateRelationshipRequest = Partial<
  Pick<NextOfKinRequest, "is_emergency_contact" | "relationship_type_id">
>;

/** PUT /persons/:id body — mirrors `updatePersonRequest`. PATCH-style,
 * narrower than `UpdatePatientRequest` (no middle_name/birthdate/
 * birthdate_estimated/alt_phone — patients-only). For editing a
 * non-patient person, e.g. a next-of-kin's own row. */
export interface UpdatePersonRequest {
  given_name?: string;
  family_name?: string;
  salutation?: string;
  sex?: string;
  email?: string;
  primary_phone?: string;
}

/** POST /persons/:id/attributes body — generic EAV route, not
 * language-specific (e.g. `{attribute_type: "preferred_language", value: "sw"}`). */
export interface CreateAttributeRequest {
  attribute_type: string;
  value: string;
}

/** PUT /persons/:id/attributes/:attributeId body — only `value` is
 * editable; `attribute_type` is fixed at creation (changing it would be a
 * different attribute, not an edit). */
export type UpdateAttributeRequest = Partial<
  Pick<CreateAttributeRequest, "value">
>;

/** GET /persons/:id/attributes response shape — mirrors `models.PersonAttribute`. */
export interface PersonAttribute {
  id: number;
  person_id: string;
  attribute_type_id: number;
  value_reference: string;
  voided: boolean;
}

/** Catalog of capturable person attributes (e.g. preferred_language) —
 * mirrors `models.PersonAttributeType`, cached in reference-store.ts. Lets
 * forms render attribute fields dynamically (by sort_weight) since each
 * hospital can declare its own set via POST /persons/attribute-types. */
export interface PersonAttributeType {
  id: number;
  name: string;
  datatype: string;
  sort_weight: number;
  retired: boolean;
  description?: string;
  concept_domain?: number;
}
