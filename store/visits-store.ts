/**
 * Visits store — real backend calls for journey §1d/§2a (start of visit,
 * optional triage encounter). Mirrors store/patients-store.ts's
 * getClient()/errorMessage() pattern exactly (design.md's "Store API
 * client pattern") — kept as its own store since visits is a distinct
 * backend module, not folded into patients-store.
 */
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError, type QueryParams } from "@/lib/api/http-client";
import * as visitsApi from "@/lib/api/visits";
import type { ListResponse } from "@/types/api";
import type {
  Visit,
  CreateVisitRequest,
  UpdateVisitRequest,
  Encounter,
  CreateEncounterRequest,
  UpdateEncounterRequest,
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
}

export const useVisitsStore = create<VisitsState>(() => ({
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
}));
