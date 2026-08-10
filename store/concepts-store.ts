/**
 * Concepts store — read-only concept-dictionary lookups. Today just concept
 * set membership (`GET /concepts/sets/:uuid/members`, `lib/api/concepts.ts`),
 * used by the vitals-recording form to discover what's currently
 * recordable. Mirrors `store/clinical-store.ts`'s own
 * getClient()/errorMessage()/Result<T> pattern exactly.
 */
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError, type QueryParams } from "@/lib/api/http-client";
import * as conceptsApi from "@/lib/api/concepts";
import type { ListResponse } from "@/types/api";
import type { ConceptSetMember } from "@/types/concepts";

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

interface ConceptsState {
  listConceptSetMembers: (
    uuid: string,
    params?: QueryParams,
  ) => Promise<Result<ListResponse<ConceptSetMember>>>;
}

export const useConceptsStore = create<ConceptsState>(() => ({
  listConceptSetMembers: async (uuid, params) => {
    try {
      const page = await conceptsApi.listConceptSetMembers(getClient(), uuid, params);
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },
}));
