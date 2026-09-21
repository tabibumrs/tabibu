/**
 * Patients store — patient registry and real backend calls scoped to a
 * Patient (`patientId`). Person-scoped calls (address/next-of-kin/
 * attributes) live in `store/persons-store.ts` instead — see its own doc
 * comment for why.
 */
import { create } from "zustand";
import { router } from "expo-router";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import {
  subscribeToUpdates,
  useNotificationsStore,
} from "@/store/notifications-store";
import { useRouteStore } from "@/store/route-store";
import { toast } from "@/components/ui/toast";
import { fullName } from "@/lib/format";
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
import type { UpdatePayload } from "@/types/realtime";
import { coreParamsKey, GLOBAL_LIST_KEY } from "@/lib/api/utils";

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

/** Stable empty-array reference for a `lists[key]` cache miss — reused
 * (not a fresh `[]` per call) so a selector like `entry?.data ??
 * EMPTY_PATIENTS` doesn't produce a new reference on every render and
 * defeat downstream memoization. */
export const EMPTY_PATIENTS: Patient[] = [];

interface PatientsState {
  /** Mirror of `lists[GLOBAL_LIST_KEY]`, kept so lookup-table screens
   * (pharmacy/laboratory/visits/triage/clinical/orders) can do
   * `patients.find(...)` without knowing about `lists`. Both writers of
   * `lists` (fetchPatients, the realtime handler below) must keep this in
   * sync. */
  patients: Patient[];
  /** Mirror of `lists[GLOBAL_LIST_KEY]?.options` — see `patients` above. */
  listOptions: ListOptions | null;
  /** Every `fetchPatients(...)` result this session, keyed by
   * `coreParamsKey(params)` — one entry per distinct filter (unfiltered, a
   * visit-type tab, a search query, ...), so paging/sorting/`include`
   * variations share an entry instead of fragmenting the cache.
   * Realtime-patched by handlePatientsUpdate below. Not persisted or
   * evicted — the set of distinct filters visited per session stays small. */
  lists: Record<string, { data: Patient[]; options: ListOptions | null }>;
  /** The `meta` half of the last `GET /patients/:id` response — not
   * consumed by any UI yet, kept for a later per-record "restrict access"
   * action keyed off `resource_table`. */
  patientMeta: DataMeta | null;

  /** GET /patients — the registry list. `params` is a bare key/value bag
   * forwarded straight through to the querystring (backend declares its own
   * filters via `listOptions`, not a hardcoded frontend type). Caches every
   * result into `lists[coreParamsKey(params)]`; only the unfiltered
   * (GLOBAL_LIST_KEY) result also updates the top-level `patients`/
   * `listOptions` mirror. */
  fetchPatients: (
    params?: QueryParams,
  ) => Promise<Result<ListResponse<Patient>>>;
  /** GET /patients/:id — standalone, not tied to the shared `patients`
   * list. Callers should hold the returned `data` themselves rather than
   * reading it back out of `patients`, which reflects whatever page the
   * last *list* fetch returned. */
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

type SetPatientsState = (
  fn: (state: PatientsState) => Partial<PatientsState>,
) => void;

/** Realtime handler for the "patients" module. Always patches `patients`;
 * only toasts when the user isn't already on the patients screen (and has
 * opted into in-app notifications) — no need to announce a change to
 * someone already staring at the list. */
function handlePatientsUpdate(set: SetPatientsState) {
  return (update: UpdatePayload) => {
    if (!update.data) return;
    const patient = update.data as Patient;
    const name = fullName(
      patient.person.given_name,
      patient.person.family_name,
    );

    if (
      update.action !== "voided" &&
      update.action !== "created" &&
      update.action !== "updated"
    ) {
      return; // unrecognized action — ignore
    }

    set((s) => {
      const lists: PatientsState["lists"] = {};
      for (const [key, entry] of Object.entries(s.lists)) {
        if (update.action === "voided") {
          lists[key] = {
            ...entry,
            data: entry.data.filter((p) => p.id !== patient.id),
          };
          continue;
        }
        const idx = entry.data.findIndex((p) => p.id === patient.id);
        const data =
          idx >= 0
            ? entry.data.map((p, i) => (i === idx ? patient : p))
            : key === GLOBAL_LIST_KEY
              ? [patient, ...entry.data]
              : entry.data; // a brand-new patient's membership in a
        // *filtered* slot (e.g. visit_type_id=3) can't be
        // evaluated from a bare Patient payload — left stale
        // until that tab's own next fetch/refresh
        lists[key] = { ...entry, data };
      }
      const global = lists[GLOBAL_LIST_KEY];
      return global
        ? { lists, patients: global.data, listOptions: global.options }
        : { lists };
    });

    const onPatientsScreen =
      useRouteStore.getState().activeModule === "patients";
    if (onPatientsScreen || !useNotificationsStore.getState().prefs.inApp)
      return;

    if (update.action === "voided") {
      toast("Patient removed", { description: name });
      return;
    }
    toast(
      update.action === "created"
        ? "New patient registered"
        : "Patient updated",
      {
        description: name,
        duration: 5000,
        image: { url: patient.person.photo_url, name },
        action: {
          label: "View",
          showButton: false,
          onClick: () =>
            router.push({
              pathname: "/patients/[id]",
              params: { id: patient.id, name },
            }),
        },
      },
    );
  };
}

export const usePatientsStore = create<PatientsState>((set) => {
  subscribeToUpdates("patients", handlePatientsUpdate(set));

  return {
    patients: [],
    listOptions: null,
    lists: { [GLOBAL_LIST_KEY]: { data: [], options: null } },
    patientMeta: null,

    fetchPatients: async (params) => {
      try {
        const page = await patientsApi.listPatients(getClient(), params);
        const key = coreParamsKey(params);
        set((s) => {
          const lists = {
            ...s.lists,
            [key]: { data: page.data, options: page.options },
          };
          return key === GLOBAL_LIST_KEY
            ? { lists, patients: page.data, listOptions: page.options }
            : { lists };
        });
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
  };
});
