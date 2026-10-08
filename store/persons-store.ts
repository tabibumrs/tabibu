/**
 * Persons store — real backend calls scoped to a Person (`personId`), not a
 * Patient. A next-of-kin, for instance, has an address/attributes/relationship
 * of their own without ever being a patient themselves — these routes live
 * here rather than in `store/patients-store.ts` for that reason.
 */
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError, type QueryParams } from "@/lib/api/http-client";
import * as personsApi from "@/lib/api/persons";
import type { Result } from "@/store/patients-store";
import { coreParamsKey, GLOBAL_LIST_KEY } from "@/lib/api/utils";
import type { ListOptions, ListResponse } from "@/types/api";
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

// Same pattern as every other domain store — copied verbatim, not reinvented.
function getClient() {
  const { activeProfileId, profiles } = useSessionStore.getState();
  const profile = profiles.find((p) => p.id === activeProfileId);
  if (!profile) throw new SDKError("No active profile", null);
  return getSessionClient(profile.backendUrl, {
    getAuthToken: () => useSessionStore.getState().activeToken,
  });
}

function errorMessage(err: unknown): string {
  if (err instanceof SDKError) return err.message;
  return "Something went wrong.";
}

/** Stable empty-array reference for a `lists[key]` cache miss — same
 * reasoning as `patients-store.ts`'s own `EMPTY_PATIENTS`. */
export const EMPTY_PERSONS: Person[] = [];

interface PersonsState {
  /** Every `fetchPersons(...)` result this session, keyed by
   * `coreParamsKey(params)` — same cache shape as `store/patients-store.ts`'s
   * own `lists`, since the persons list screen pages/searches the same way. */
  lists: Record<string, { data: Person[]; options: ListOptions | null }>;
  /** GET /persons — the registry list. */
  fetchPersons: (params?: QueryParams) => Promise<Result<ListResponse<Person>>>;
  /** GET /persons/:id — standalone, not tied to the shared list cache. */
  getPerson: (id: string) => Promise<Result<Person>>;
  createPerson: (body: CreatePersonRequest) => Promise<Result<Person>>;
  voidPerson: (id: string) => Promise<Result<void>>;
  /** GET /persons/:id/relationships?direction=. Stateless passthrough — no
   * store-level cache, same shape as `store/visits-store.ts`'s own
   * `fetchVisits`, since only the currently-open detail screen ever needs
   * a given person's relationships. */
  fetchRelationships: (
    personId: string,
    direction: RelationshipDirection,
  ) => Promise<Result<ListResponse<RelationshipWithPerson>>>;

  createAddress: (
    personId: string,
    body: CreateAddressRequest,
  ) => Promise<Result<PersonAddress>>;
  /** PUT /persons/:id/address/:addressId — `body` should already be a diff. */
  updateAddress: (
    personId: string,
    addressId: number,
    body: UpdateAddressRequest,
  ) => Promise<Result<PersonAddress>>;
  createNextOfKin: (
    personId: string,
    body: NextOfKinRequest,
  ) => Promise<Result<NextOfKinResult>>;
  /** PUT /persons/:id/next-of-kin/:relationshipId — only the
   * Relationship's own fields (currently just `is_emergency_contact`). */
  updateRelationship: (
    personId: string,
    relationshipId: number,
    body: UpdateRelationshipRequest,
  ) => Promise<Result<Relationship>>;
  /** PUT /persons/:id — edits a person who isn't a patient, e.g. a
   * next-of-kin's own row (given_name/family_name/phone). */
  updatePerson: (
    id: string,
    body: UpdatePersonRequest,
  ) => Promise<Result<Person>>;
  createAttribute: (
    personId: string,
    body: CreateAttributeRequest,
  ) => Promise<Result<PersonAttribute>>;
  /** PUT /persons/:id/attributes/:attributeId. */
  updateAttribute: (
    personId: string,
    attributeId: number,
    body: UpdateAttributeRequest,
  ) => Promise<Result<PersonAttribute>>;
}

export const usePersonsStore = create<PersonsState>((set) => ({
  lists: { [GLOBAL_LIST_KEY]: { data: [], options: null } },

  fetchPersons: async (params) => {
    try {
      const page = await personsApi.listPersons(getClient(), params);
      const key = coreParamsKey(params);
      set((s) => ({ lists: { ...s.lists, [key]: { data: page.data, options: page.options } } }));
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  getPerson: async (id) => {
    try {
      const res = await personsApi.getPerson(getClient(), id);
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  createPerson: async (body) => {
    try {
      const person = await personsApi.createPerson(getClient(), body);
      return { ok: true, data: person };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  voidPerson: async (id) => {
    try {
      await personsApi.voidPerson(getClient(), id);
      return { ok: true, data: undefined };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  fetchRelationships: async (personId, direction) => {
    try {
      const page = await personsApi.listRelationships(getClient(), personId, direction);
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  createAddress: async (personId, body) => {
    try {
      const address = await personsApi.createAddress(
        getClient(),
        personId,
        body,
      );
      return { ok: true, data: address };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  updateAddress: async (personId, addressId, body) => {
    try {
      const address = await personsApi.updateAddress(
        getClient(),
        personId,
        addressId,
        body,
      );
      return { ok: true, data: address };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  createNextOfKin: async (personId, body) => {
    try {
      const result = await personsApi.createNextOfKin(
        getClient(),
        personId,
        body,
      );
      return { ok: true, data: result };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  updateRelationship: async (personId, relationshipId, body) => {
    try {
      const relationship = await personsApi.updateRelationship(
        getClient(),
        personId,
        relationshipId,
        body,
      );
      return { ok: true, data: relationship };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  updatePerson: async (id, body) => {
    try {
      const person = await personsApi.updatePerson(getClient(), id, body);
      return { ok: true, data: person };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  createAttribute: async (personId, body) => {
    try {
      const attribute = await personsApi.createAttribute(
        getClient(),
        personId,
        body,
      );
      return { ok: true, data: attribute };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  updateAttribute: async (personId, attributeId, body) => {
    try {
      const attribute = await personsApi.updateAttribute(
        getClient(),
        personId,
        attributeId,
        body,
      );
      return { ok: true, data: attribute };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },
}));
