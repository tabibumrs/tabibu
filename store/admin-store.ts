/**
 * Admin store — user and role management.
 * Mirrors the backend `admin` module. `fetchUsers` is the first real
 * function here — the rest stays a scaffold until those admin screens are
 * built; added now to support the persons detail screen's "is this person
 * also a user account" check.
 */
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError, type QueryParams } from "@/lib/api/http-client";
import * as adminApi from "@/lib/api/admin";
import type { Result } from "@/store/patients-store";
import type { ListResponse } from "@/types/api";
import type { User } from "@/types/admin";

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

interface AdminState {
  /** GET /admin/users — stateless passthrough, no store-level cache
   * (mirrors `store/visits-store.ts`'s own `fetchVisits`), since callers so
   * far only need a one-off lookup (e.g. `?person_id=`), not a shared list. */
  fetchUsers: (params?: QueryParams) => Promise<Result<ListResponse<User>>>;
}

export const useAdminStore = create<AdminState>()(() => ({
  fetchUsers: async (params) => {
    try {
      const page = await adminApi.listUsers(getClient(), params);
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },
}));
