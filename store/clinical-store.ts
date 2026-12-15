/**
 * Clinical store — observations/vitals/allergies, real. GET /vitals
 * (`lib/api/clinical.ts`), mirroring `store/patients-store.ts`'s
 * `fetchPatients`/`listPatients` pattern. `recordVitals` is the write
 * counterpart (`POST /encounters/:id/vitals`) — visit notes (another
 * still-unwired write) remain deferred, as their own pass. Allergies follow
 * the same fetch/write split, scoped by patient id rather than encounter id.
 */
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError, type QueryParams } from "@/lib/api/http-client";
import * as clinicalApi from "@/lib/api/clinical";
import type { DataResponse, ListOptions, ListResponse } from "@/types/api";
import type {
  RecordVitalsRequest,
  VitalsEntry,
  VitalsResult,
  RecordAllergyRequest,
  UpdateAllergyRequest,
  AllergyEntry,
  CreatePatientConditionRequest,
  UpdatePatientConditionRequest,
  PatientConditionEntry,
  ClinicalDocumentEntry,
  CreateClinicalDocumentRequest,
  UpdateClinicalDocumentRequest,
} from "@/types/clinical";

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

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

interface ClinicalState {
  fetchDocuments: (patientId: string, params?: QueryParams) => Promise<Result<ListResponse<ClinicalDocumentEntry>>>;
  getDocument: (id: number) => Promise<Result<ClinicalDocumentEntry>>;
  createDocument: (patientId: string, body: CreateClinicalDocumentRequest) => Promise<Result<ClinicalDocumentEntry>>;
  updateDocument: (id: number, body: UpdateClinicalDocumentRequest) => Promise<Result<ClinicalDocumentEntry>>;
  voidDocument: (id: number) => Promise<Result<void>>;

  /** Last-fetched GET /vitals page — always patient-scoped in practice (see
   * `fetchVitals`'s own doc comment), so unlike `patients-store.ts`'s
   * `patients` this is simply overwritten by every call, not merged. */
  entries: VitalsEntry[];
  vitalsOptions: ListOptions | null;
  /** GET /vitals — callers pass `{patient_id, ...}` explicitly (see
   * `lib/api/clinical.ts`'s own doc comment for why this endpoint doesn't
   * hide that behind a dedicated `fetchPatientVitals`-style function). */
  fetchVitals: (
    params?: QueryParams,
  ) => Promise<Result<ListResponse<VitalsEntry>>>;
  /** POST /encounters/:id/vitals — records one vitals-taking event. Doesn't
   * write into `entries`/`vitalsOptions` itself; the caller (Vitals tab)
   * re-fetches via `fetchVitals` to pick up the new reading. */
  recordVitals: (
    encounterId: number,
    body: RecordVitalsRequest,
  ) => Promise<Result<VitalsResult>>;

  /** Last-fetched GET /patients/:id/allergies page — same "always
   * patient-scoped, simply overwritten" convention as `entries` above. */
  allergies: AllergyEntry[];
  allergiesOptions: ListOptions | null;
  fetchAllergies: (
    patientId: string,
    params?: QueryParams,
  ) => Promise<Result<ListResponse<AllergyEntry>>>;
  /** POST /patients/:id/allergies. Doesn't write into `allergies` itself —
   * the caller (Allergies tab) re-fetches via `fetchAllergies`. */
  recordAllergy: (
    patientId: string,
    body: RecordAllergyRequest,
  ) => Promise<Result<AllergyEntry>>;
  updateAllergy: (
    id: number,
    body: UpdateAllergyRequest,
  ) => Promise<Result<DataResponse<AllergyEntry>>>;
  voidAllergy: (id: number, reason?: string) => Promise<Result<void>>;

  /** Last-fetched GET /patients/:id/conditions page — same "always
   * patient-scoped, simply overwritten" convention as `allergies` above. */
  conditions: PatientConditionEntry[];
  conditionsOptions: ListOptions | null;
  fetchConditions: (
    patientId: string,
    params?: QueryParams,
  ) => Promise<Result<ListResponse<PatientConditionEntry>>>;
  /** POST /patients/:id/conditions. Doesn't write into `conditions` itself —
   * the caller (Conditions tab) re-fetches via `fetchConditions`. */
  recordCondition: (
    patientId: string,
    body: CreatePatientConditionRequest,
  ) => Promise<Result<PatientConditionEntry>>;
  updateCondition: (
    id: number,
    body: UpdatePatientConditionRequest,
  ) => Promise<Result<DataResponse<PatientConditionEntry>>>;
  voidCondition: (id: number) => Promise<Result<void>>;
}

export const useClinicalStore = create<ClinicalState>((set) => ({
  entries: [],
  vitalsOptions: null,

  fetchVitals: async (params) => {
    try {
      const page = await clinicalApi.listVitals(getClient(), params);
      // Always writes, unlike patients-store.ts's isGlobalListQuery gate —
      // that gate exists to protect the shared "all patients" cache from a
      // scoped/filtered query stomping on it. Vitals has no such global-list
      // concept to protect: every real call is patient-scoped (patient_id
      // is always present), so gating on "no filter beyond pagination"
      // would never be true and this would never write.
      set({ entries: page.data, vitalsOptions: page.options });
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  recordVitals: async (encounterId, body) => {
    try {
      const result = await clinicalApi.recordVitals(getClient(), encounterId, body);
      return { ok: true, data: result };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  allergies: [],
  allergiesOptions: null,

  fetchDocuments: async (patientId, params) => {
    try {
      return { ok: true, data: await clinicalApi.listDocuments(getClient(), patientId, params) };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },
  getDocument: async (id) => {
    try {
      return { ok: true, data: await clinicalApi.getDocument(getClient(), id) };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },
  createDocument: async (patientId, body) => {
    try {
      return { ok: true, data: await clinicalApi.createDocument(getClient(), patientId, body) };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },
  updateDocument: async (id, body) => {
    try {
      return { ok: true, data: await clinicalApi.updateDocument(getClient(), id, body) };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },
  voidDocument: async (id) => {
    try {
      await clinicalApi.voidDocument(getClient(), id);
      return { ok: true, data: undefined };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  fetchAllergies: async (patientId, params) => {
    try {
      const page = await clinicalApi.listAllergies(getClient(), patientId, params);
      set({ allergies: page.data, allergiesOptions: page.options });
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  recordAllergy: async (patientId, body) => {
    try {
      const result = await clinicalApi.recordAllergy(getClient(), patientId, body);
      return { ok: true, data: result };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  updateAllergy: async (id, body) => {
    try {
      const result = await clinicalApi.updateAllergy(getClient(), id, body);
      return { ok: true, data: result };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  voidAllergy: async (id, reason) => {
    try {
      await clinicalApi.voidAllergy(getClient(), id, reason);
      return { ok: true, data: undefined };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  conditions: [],
  conditionsOptions: null,

  fetchConditions: async (patientId, params) => {
    try {
      const page = await clinicalApi.listConditions(
        getClient(),
        patientId,
        params,
      );
      set({ conditions: page.data, conditionsOptions: page.options });
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  recordCondition: async (patientId, body) => {
    try {
      const result = await clinicalApi.recordCondition(
        getClient(),
        patientId,
        body,
      );
      return { ok: true, data: result };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  updateCondition: async (id, body) => {
    try {
      const result = await clinicalApi.updateCondition(getClient(), id, body);
      return { ok: true, data: result };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  voidCondition: async (id) => {
    try {
      await clinicalApi.voidCondition(getClient(), id);
      return { ok: true, data: undefined };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },
}));
