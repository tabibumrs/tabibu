/**
 * Visits store — real backend calls for journey §1d/§2a (start of visit,
 * optional triage encounter). Mirrors store/patients-store.ts's
 * getClient()/errorMessage() pattern exactly (docs/architecture.md,
 * "Stores") — kept as its own store since visits is a distinct
 * backend module, not folded into patients-store.
 */
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError, type QueryParams } from "@/lib/api/http-client";
import * as visitsApi from "@/lib/api/visits";
import type { ListOptions, ListResponse } from "@/types/api";
import type { Patient } from "@/types/patients";
import { coreParamsKey } from "@/lib/api/utils";
import type {
  Visit,
  CreateVisitRequest,
  UpdateVisitRequest,
  Encounter,
  CreateEncounterRequest,
  UpdateEncounterRequest,
  EncounterDiagnosisEntry,
  CreateEncounterDiagnosisRequest,
  UpdateEncounterDiagnosisRequest,
  Appointment,
  CreateAppointmentRequest,
  UpdateAppointmentRequest,
} from "@/types/visits";
import type { Result } from "@/store/patients-store";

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

interface VisitsState {
  /** GET /visits — callers pass `{patient_id, ...}` explicitly, same
   * hardcoded-filter reasoning as `lib/api/clinical.ts`'s `listVitals`. */
  fetchVisits: (params?: QueryParams) => Promise<Result<ListResponse<Visit>>>;
  /** GET /encounters — callers pass `{patient_id, ...}` explicitly, same
   * hardcoded-filter reasoning as `fetchVisits`. */
  fetchEncounters: (
    params?: QueryParams,
  ) => Promise<Result<ListResponse<Encounter>>>;
  createVisit: (body: CreateVisitRequest) => Promise<Result<Visit>>;
  updateVisit: (id: number, body: UpdateVisitRequest) => Promise<Result<Visit>>;
  createEncounter: (
    visitId: number,
    body: CreateEncounterRequest,
  ) => Promise<Result<Encounter>>;
  updateEncounter: (
    id: number,
    body: UpdateEncounterRequest,
  ) => Promise<Result<Encounter>>;
  /** GET /patients/:id/diagnoses — one patient's own diagnoses across
   * every encounter, paginated (unlike fetchEncounters/fetchVisits above,
   * this is always patient-scoped — there's no meaningful "all diagnoses"
   * view). */
  fetchPatientDiagnoses: (
    patientId: string,
    params?: QueryParams,
  ) => Promise<Result<ListResponse<EncounterDiagnosisEntry>>>;
  createEncounterDiagnosis: (
    encounterId: number,
    body: CreateEncounterDiagnosisRequest,
  ) => Promise<Result<EncounterDiagnosisEntry>>;
  updateEncounterDiagnosis: (
    id: number,
    body: UpdateEncounterDiagnosisRequest,
  ) => Promise<Result<EncounterDiagnosisEntry>>;
  voidEncounterDiagnosis: (id: number) => Promise<Result<void>>;

  /** Every `fetchAppointments(...)` result this session, keyed by
   * coreParamsKey (a calendar range + filters is one key), so flipping
   * back to a week already seen renders instantly while it refreshes. */
  appointmentLists: Record<string, { data: Appointment[]; options: ListOptions | null }>;
  /** Patients resolved by `include=patient`, by id. */
  appointmentPatients: Record<string, Patient>;
  /** GET /appointments — always `include=patient`. */
  fetchAppointments: (params?: QueryParams) => Promise<Result<ListResponse<Appointment>>>;
  getAppointment: (id: number) => Promise<Result<Appointment>>;
  createAppointment: (body: CreateAppointmentRequest) => Promise<Result<Appointment>>;
  updateAppointment: (id: number, body: UpdateAppointmentRequest) => Promise<Result<Appointment>>;
  checkInAppointment: (id: number) => Promise<Result<{ appointment: Appointment; visit: Visit }>>;
}

/** Patches one appointment into every cached list that holds it. */
function patchAppointment(
  lists: VisitsState["appointmentLists"],
  appt: Appointment,
): VisitsState["appointmentLists"] {
  const out: VisitsState["appointmentLists"] = {};
  for (const [key, entry] of Object.entries(lists)) {
    out[key] = {
      ...entry,
      data: entry.data.map((a) => (a.id === appt.id ? appt : a)),
    };
  }
  return out;
}

export const useVisitsStore = create<VisitsState>((set) => ({
  appointmentLists: {},
  appointmentPatients: {},

  fetchAppointments: async (params) => {
    try {
      const page = await visitsApi.listAppointments(getClient(), {
        ...params,
        include: "patient",
      });
      const patients = (page.included?.patient ?? {}) as Record<string, Patient>;
      set((s) => ({
        appointmentLists: {
          ...s.appointmentLists,
          [coreParamsKey(params)]: { data: page.data, options: page.options },
        },
        appointmentPatients: { ...s.appointmentPatients, ...patients },
      }));
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  getAppointment: async (id) => {
    try {
      const appt = await visitsApi.getAppointment(getClient(), id);
      return { ok: true, data: appt };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  createAppointment: async (body) => {
    try {
      const appt = await visitsApi.createAppointment(getClient(), body);
      return { ok: true, data: appt };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  updateAppointment: async (id, body) => {
    try {
      const appt = await visitsApi.updateAppointment(getClient(), id, body);
      set((s) => ({ appointmentLists: patchAppointment(s.appointmentLists, appt) }));
      return { ok: true, data: appt };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  checkInAppointment: async (id) => {
    try {
      const res = await visitsApi.checkInAppointment(getClient(), id);
      set((s) => ({
        appointmentLists: patchAppointment(s.appointmentLists, res.appointment),
      }));
      return { ok: true, data: res };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  fetchVisits: async (params) => {
    try {
      const page = await visitsApi.listVisits(getClient(), params);
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  fetchEncounters: async (params) => {
    try {
      const page = await visitsApi.listEncounters(getClient(), params);
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  createVisit: async (body) => {
    try {
      const visit = await visitsApi.createVisit(getClient(), body);
      return { ok: true, data: visit };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  updateVisit: async (id, body) => {
    try {
      const visit = await visitsApi.updateVisit(getClient(), id, body);
      return { ok: true, data: visit };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  createEncounter: async (visitId, body) => {
    try {
      const encounter = await visitsApi.createEncounter(getClient(), visitId, body);
      return { ok: true, data: encounter };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  updateEncounter: async (id, body) => {
    try {
      const encounter = await visitsApi.updateEncounter(getClient(), id, body);
      return { ok: true, data: encounter };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  fetchPatientDiagnoses: async (patientId, params) => {
    try {
      const page = await visitsApi.listPatientDiagnoses(getClient(), patientId, params);
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  createEncounterDiagnosis: async (encounterId, body) => {
    try {
      const entry = await visitsApi.createEncounterDiagnosis(getClient(), encounterId, body);
      return { ok: true, data: entry };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  updateEncounterDiagnosis: async (id, body) => {
    try {
      const entry = await visitsApi.updateEncounterDiagnosis(getClient(), id, body);
      return { ok: true, data: entry };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  voidEncounterDiagnosis: async (id) => {
    try {
      await visitsApi.voidEncounterDiagnosis(getClient(), id);
      return { ok: true, data: undefined };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },
}));
