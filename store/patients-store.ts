/**
 * Patients store — patient registry and real backend calls scoped to a
 * Patient (`patientId`). Person-scoped calls (address/next-of-kin/
 * attributes) live in `store/persons-store.ts` instead — see its own doc
 * comment for why.
 */
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError, type QueryParams } from "@/lib/api/http-client";
import * as patientsApi from "@/lib/api/patients";
import type { DataMeta, ListOptions, ListResponse } from "@/types/api";
import type {
  Patient,
  RegisterPatientRequest,
  UpdatePatientRequest,
  PatientIdentifier,
  CreateIdentifierRequest,
  UpdateIdentifierRequest,
  PatientQueueEntry,
  CreateQueueEntryRequest,
  UpdateQueueEntryRequest,
} from "@/types/patients";
import { isGlobalListQuery } from "@/lib/api/utils";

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

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

interface PatientsState {
  patients: Patient[];
  /** The `options` half of the last `GET /patients` response — not
   * consumed by any UI yet, kept around for the filter-building work this
   * enables later (sortable/filterable fields the backend already declares). */
  listOptions: ListOptions | null;
  /** The `meta` half of the last `GET /patients/:id` response — not
   * consumed by any UI yet, kept for a later per-record "restrict access"
   * action keyed off `resource_table`. */
  patientMeta: DataMeta | null;

  /** GET /patients — the registry list. `params` is a bare key/value bag
   * (see `lib/api/patients.ts`'s `listPatients` for why — the backend
   * declares its own accepted filters via `listOptions`, not a hardcoded
   * frontend type) forwarded straight through to the querystring.
   *
   * Always returns the fetched `{data, options}` to the caller, but only
   * writes it into `patients`/`listOptions` when called with no params —
   * that's the one case ("all patients, unfiltered") worth caching as a
   * shared global list other screens can read via `patients`/`listOptions`
   * directly. A filtered/scoped call (e.g. one tab's own query, once
   * tab-switch filtering is wired) never touches the shared state — each
   * caller holds its own result instead, so sibling tabs calling this with
   * different params can't stomp on each other's data. */
  fetchPatients: (
    params?: QueryParams,
  ) => Promise<Result<ListResponse<Patient>>>;
  /** GET /patients/:id — a standalone fetch, not tied to the shared
   * `patients` list. Callers needing this one record (e.g. the patient
   * detail screen) should hold the returned `data` themselves rather than
   * reading it back out of `patients` — that array represents whatever the
   * last *list* fetch returned (a specific filtered/paginated page), and
   * splicing an unrelated single record into it would corrupt that. */
  getPatient: (id: string) => Promise<Result<Patient>>;

  registerPatient: (body: RegisterPatientRequest) => Promise<Result<Patient>>;
  /** PUT /patients/:id — edit-in-place once a patient already exists.
   * `body` should already be a diff (see `lib/forms.ts`'s `diff`), not the
   * full object — this action just forwards it. */
  updatePatient: (
    id: string,
    body: UpdatePatientRequest,
  ) => Promise<Result<Patient>>;
  createIdentifier: (
    patientId: string,
    body: CreateIdentifierRequest,
  ) => Promise<Result<PatientIdentifier>>;
  /** PUT /patients/:id/identifiers/:identifierId. */
  updateIdentifier: (
    patientId: string,
    identifierId: number,
    body: UpdateIdentifierRequest,
  ) => Promise<Result<PatientIdentifier>>;
  createQueueEntry: (
    patientId: string,
    body: CreateQueueEntryRequest,
  ) => Promise<Result<PatientQueueEntry>>;
  /** PUT /patients/:id/queue/:queueId. */
  updateQueueEntry: (
    patientId: string,
    queueId: number,
    body: UpdateQueueEntryRequest,
  ) => Promise<Result<PatientQueueEntry>>;
  /** GET /patients/queue — stateless passthrough (no store-level caching,
   * same shape as `visits-store.ts`'s `fetchVisits`) since each caller
   * (triage/visits/clinical screens, the chart's own queue lookup) holds
   * its own fetched page rather than sharing one global list. */
  fetchQueue: (
    params?: QueryParams,
  ) => Promise<Result<ListResponse<PatientQueueEntry>>>;
}

export const usePatientsStore = create<PatientsState>((set) => ({
  patients: [],
  listOptions: null,
  patientMeta: null,

  fetchPatients: async (params) => {
    try {
      const page = await patientsApi.listPatients(getClient(), params);
      if (isGlobalListQuery(params)) {
        set({ patients: page.data, listOptions: page.options });
      }
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  getPatient: async (id) => {
    try {
      const res = await patientsApi.getPatient(getClient(), id);
      set({ patientMeta: res.meta });
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  registerPatient: async (body) => {
    try {
      const patient = await patientsApi.registerPatient(getClient(), body);
      return { ok: true, data: patient };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  updatePatient: async (id, body) => {
    try {
      const patient = await patientsApi.updatePatient(getClient(), id, body);
      return { ok: true, data: patient };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  createIdentifier: async (patientId, body) => {
    try {
      const identifier = await patientsApi.createIdentifier(
        getClient(),
        patientId,
        body,
      );
      return { ok: true, data: identifier };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  updateIdentifier: async (patientId, identifierId, body) => {
    try {
      const identifier = await patientsApi.updateIdentifier(
        getClient(),
        patientId,
        identifierId,
        body,
      );
      return { ok: true, data: identifier };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  createQueueEntry: async (patientId, body) => {
    try {
      const entry = await patientsApi.createQueueEntry(
        getClient(),
        patientId,
        body,
      );
      return { ok: true, data: entry };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  updateQueueEntry: async (patientId, queueId, body) => {
    try {
      const entry = await patientsApi.updateQueueEntry(
        getClient(),
        patientId,
        queueId,
        body,
      );
      return { ok: true, data: entry };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  fetchQueue: async (params) => {
    try {
      const page = await patientsApi.listQueue(getClient(), params);
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },
}));
