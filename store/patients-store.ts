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

/** Pagination/sort keys `GET /patients` accepts alongside every filter
 * (`pkg/listquery.ParseParams` — shared by every list endpoint) — a
 * `fetchPatients` call carrying only these (or none at all) is still "the
 * global list", just paging/sorting through it; anything else present
 * means the caller scoped the query with a real filter. */
const PAGINATION_PARAM_KEYS = new Set(["page", "per_page", "sort", "order"]);

function isGlobalListQuery(params: QueryParams | undefined): boolean {
  if (!params) return true;
  return Object.keys(params).every((k) => PAGINATION_PARAM_KEYS.has(k));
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
  /** GET /patients/:id — upserts the result into `patients` so any
   * `patients.find(...)` lookup elsewhere resolves once this settles. */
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
}

export const usePatientsStore = create<PatientsState>((set) => ({
  patients: [],
  listOptions: null,
  patientMeta: null,

  fetchPatients: async (params) => {
    try {
      const page = await patientsApi.listPatients(getClient(), params);
      if (isGlobalListQuery(params)) {
        // Page 1 (or unset — the default) replaces; page 2+ is a "load
        // more" of the same global list, so it appends instead.
        set((s) => ({
          patients:
            page.options.meta.page > 1
              ? [...s.patients, ...page.data]
              : page.data,
          listOptions: page.options,
        }));
      }
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  getPatient: async (id) => {
    try {
      const res = await patientsApi.getPatient(getClient(), id);
      set((s) => {
        const exists = s.patients.some((p) => p.id === res.data.id);
        return {
          patients: exists
            ? s.patients.map((p) => (p.id === res.data.id ? res.data : p))
            : [res.data, ...s.patients],
          patientMeta: res.meta,
        };
      });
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
}));
