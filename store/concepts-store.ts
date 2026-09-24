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
import type { ConceptSetMember, ConceptListItem } from "@/types/concepts";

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
  /** GET /concepts — dictionary-wide search, e.g. for a live "Condition"
   * typeahead. Unlike listConceptSetMembers this isn't scoped to one
   * curated set, so callers pass `class_id` themselves when they want to
   * narrow it (see resolveConceptClassId). */
  listConcepts: (
    params?: QueryParams,
  ) => Promise<Result<ListResponse<ConceptListItem>>>;
  /** Resolves a concept class name (e.g. "Diagnosis") to its id, cached
   * per name for the lifetime of the store — callers doing a live search
   * scoped to one class shouldn't re-fetch it on every keystroke. */
  conceptClassIdsByName: Record<string, number>;
  resolveConceptClassId: (name: string) => Promise<Result<number | null>>;
}

export const useConceptsStore = create<ConceptsState>((set, get) => ({
  listConceptSetMembers: async (uuid, params) => {
    try {
      const page = await conceptsApi.listConceptSetMembers(getClient(), uuid, params);
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  listConcepts: async (params) => {
    try {
      const page = await conceptsApi.listConcepts(getClient(), params);
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  conceptClassIdsByName: {},

  resolveConceptClassId: async (name) => {
    const cached = get().conceptClassIdsByName[name];
    if (cached !== undefined) return { ok: true, data: cached };
    try {
      const page = await conceptsApi.listConceptClasses(getClient(), {
        query: name,
        per_page: 1,
      });
      const match = page.data.find(
        (c) => c.name.toLowerCase() === name.toLowerCase(),
      );
      if (!match) return { ok: true, data: null };
      set((s) => ({
        conceptClassIdsByName: { ...s.conceptClassIdsByName, [name]: match.id },
      }));
      return { ok: true, data: match.id };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },
}));
