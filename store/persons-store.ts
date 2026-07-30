/**
 * Persons store — real backend calls scoped to a Person (`personId`), not a
 * Patient. A next-of-kin, for instance, has an address/attributes/relationship
 * of their own without ever being a patient themselves — these routes live
 * here rather than in `store/patients-store.ts` for that reason.
 */
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError } from "@/lib/api/http-client";
import * as personsApi from "@/lib/api/persons";
import type { Result } from "@/store/patients-store";
import type {
  PersonAddress,
  CreateAddressRequest,
  UpdateAddressRequest,
  NextOfKinRequest,
  NextOfKinResult,
  Relationship,
  UpdateRelationshipRequest,
  Person,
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

interface PersonsState {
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

export const usePersonsStore = create<PersonsState>(() => ({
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
