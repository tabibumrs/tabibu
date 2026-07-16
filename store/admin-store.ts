/**
 * Admin store — user and role management.
 * Mirrors the backend `admin` module. Scaffold only; implement when the
 * admin API endpoints are built.
 */
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError } from "@/lib/api/http-client";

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

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
interface AdminState {}

export const useAdminStore = create<AdminState>()(() => ({}));
