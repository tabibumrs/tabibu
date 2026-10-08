import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import * as referenceApi from "@/lib/api/reference";
import { SDKError } from "@/lib/api/http-client";
import type { VisitType, EncounterType } from "@/types/visits";
import type { PatientIdentifierType } from "@/types/patients";
import type { PersonAttributeType, RelationshipType } from "@/types/persons";
import type { Department, Installation } from "@/types/admin";
import type { ListResponse } from "@/types/api";

interface ReferenceState {
  /** Flat `{"<enum_name>": ["value1", "value2", ...]}` map — see GET /enums. */
  enums: Record<string, string[]>;
  visitTypes: VisitType[];
  identifierTypes: PatientIdentifierType[];
  attributeTypes: PersonAttributeType[];
  /** No privilege gate — GET /admin/departments is auth-only, same as /enums. */
  departments: Department[];
  encounterTypes: EncounterType[];
  relationshipTypes: RelationshipType[];
  /** No privilege gate — GET /admin/installation is auth-only, same as
   * /enums. Read-only in the app (see settings/general.tsx); editing it
   * requires the admin module, not built yet. Null until the first
   * fetchAll() resolves. */
  installation: Installation | null;
  loading: boolean;
  /** True once a fetch has completed at least once — distinct from `loading`
   * so callers can tell "never fetched yet" apart from "currently refetching". */
  loaded: boolean;
  error: string | null;

  fetchAll: () => Promise<void>;
}

// Same pattern as every other domain store (design.md's "Store API client
// pattern") — copied verbatim, not reinvented.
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

const EMPTY_VISIT_TYPES_PAGE: ListResponse<VisitType> = {
  data: [],
  options: { meta: { page: 1, per_page: 20, total: 0, total_pages: 1 } },
};

const EMPTY_IDENTIFIER_TYPES_PAGE: ListResponse<PatientIdentifierType> = {
  data: [],
  options: { meta: { page: 1, per_page: 20, total: 0, total_pages: 1 } },
};

const EMPTY_ATTRIBUTE_TYPES_PAGE: ListResponse<PersonAttributeType> = {
  data: [],
  options: { meta: { page: 1, per_page: 20, total: 0, total_pages: 1 } },
};

const EMPTY_ENCOUNTER_TYPES_PAGE: ListResponse<EncounterType> = {
  data: [],
  options: { meta: { page: 1, per_page: 20, total: 0, total_pages: 1 } },
};

const EMPTY_RELATIONSHIP_TYPES_PAGE: ListResponse<RelationshipType> = {
  data: [],
  options: { meta: { page: 1, per_page: 20, total: 0, total_pages: 1 } },
};

export const useReferenceStore = create<ReferenceState>()((set) => ({
  enums: {},
  visitTypes: [],
  identifierTypes: [],
  attributeTypes: [],
  departments: [],
  encounterTypes: [],
  relationshipTypes: [],
  installation: null,
  loading: false,
  loaded: false,
  error: null,

  fetchAll: async () => {
    set({ loading: true, error: null });
    try {
      const client = getClient();
      const activeProfile = useSessionStore
        .getState()
        .profiles.find(
          (p) => p.id === useSessionStore.getState().activeProfileId,
        );
      // GET /visits/types requires visits:read, GET /patients/identifier-types
      // requires patients:read, GET /persons/attribute-types requires
      // persons:read — skip whichever a role doesn't hold, rather than
      // eating a needless 403. GET /enums is auth-only (no privilege check),
      // always fetched.
      const canReadVisits =
        !!activeProfile &&
        (activeProfile.isSuperAdmin ||
          activeProfile.privileges.includes("visits:read"));
      const canReadPatients =
        !!activeProfile &&
        (activeProfile.isSuperAdmin ||
          activeProfile.privileges.includes("patients:read"));
      const canReadPersons =
        !!activeProfile &&
        (activeProfile.isSuperAdmin ||
          activeProfile.privileges.includes("persons:read"));

      const [
        enums,
        visitTypesPage,
        identifierTypesPage,
        attributeTypesPage,
        departmentsPage,
        encounterTypesPage,
        relationshipTypesPage,
        installation,
      ] = await Promise.all([
        referenceApi.listEnums(client),
        canReadVisits
          ? referenceApi.listVisitTypes(client)
          : Promise.resolve(EMPTY_VISIT_TYPES_PAGE),
        canReadPatients
          ? referenceApi.listIdentifierTypes(client)
          : Promise.resolve(EMPTY_IDENTIFIER_TYPES_PAGE),
        canReadPersons
          ? referenceApi.listAttributeTypes(client)
          : Promise.resolve(EMPTY_ATTRIBUTE_TYPES_PAGE),
        referenceApi.listDepartments(client),
        canReadVisits
          ? referenceApi.listEncounterTypes(client)
          : Promise.resolve(EMPTY_ENCOUNTER_TYPES_PAGE),
        canReadPersons
          ? referenceApi.listRelationshipTypes(client)
          : Promise.resolve(EMPTY_RELATIONSHIP_TYPES_PAGE),
        referenceApi.getInstallation(client),
      ]);

      set({
        enums,
        visitTypes: visitTypesPage.data,
        identifierTypes: identifierTypesPage.data,
        attributeTypes: attributeTypesPage.data,
        departments: departmentsPage.data,
        encounterTypes: encounterTypesPage.data,
        relationshipTypes: relationshipTypesPage.data,
        installation,
        loading: false,
        loaded: true,
      });
    } catch (err) {
      set({ loading: false, error: errorMessage(err) });
    }
  },
}));
