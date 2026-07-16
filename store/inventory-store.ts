/**
 * Inventory store — stock items by department.
 * Mirrors the backend `inventory` module. Scaffold only; implement when the
 * inventory API endpoints are built.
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
interface InventoryState {}

export const useInventoryStore = create<InventoryState>()(() => ({}));
