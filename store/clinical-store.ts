/**
 * Clinical store — observations/vitals, real. GET /vitals
 * (`lib/api/clinical.ts`), mirroring `store/patients-store.ts`'s
 * `fetchPatients`/`listPatients` pattern. `recordVitals` is the write
 * counterpart (`POST /encounters/:id/vitals`) — visit notes (another
 * still-unwired write) remain deferred, as their own pass.
 */
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError, type QueryParams } from "@/lib/api/http-client";
import * as clinicalApi from "@/lib/api/clinical";
import type { ListOptions, ListResponse } from "@/types/api";
import type { RecordVitalsRequest, VitalsEntry, VitalsResult } from "@/types/clinical";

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
}));
