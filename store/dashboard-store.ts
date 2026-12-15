/**
 * Dashboard store — GET /dashboard, cached per range so flipping Week ↔
 * Month is instant after the first load. Refreshed on focus, on pull, and
 * (debounced) whenever a realtime update lands for a module the dashboard
 * summarises — so the figures move while the screen is open.
 */
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { SDKError } from "@/lib/api/http-client";
import * as dashboardApi from "@/lib/api/dashboard";
import { useSessionStore } from "@/store/session-store";
import { subscribeToUpdates } from "@/store/notifications-store";
import type { Result } from "@/store/patients-store";
import type { DashboardData } from "@/types/dashboard";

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

export type DashboardRange = "week" | "month";

interface DashboardState {
  range: DashboardRange;
  byRange: Partial<Record<DashboardRange, DashboardData>>;
  setRange: (range: DashboardRange) => void;
  fetchDashboard: (range?: DashboardRange) => Promise<Result<DashboardData>>;
}

const LIVE_MODULES = ["patients", "visits", "appointments", "orders", "billing", "inventory"];

export const useDashboardStore = create<DashboardState>((set, get) => {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const refreshSoon = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void get().fetchDashboard(), 1500);
  };
  for (const m of LIVE_MODULES) subscribeToUpdates(m, refreshSoon);

  return {
    range: "week",
    byRange: {},
    setRange: (range) => {
      set({ range });
      void get().fetchDashboard(range);
    },
    fetchDashboard: async (range = get().range) => {
      try {
        const data = await dashboardApi.getDashboard(getClient(), range);
        set((s) => ({ byRange: { ...s.byRange, [range]: data } }));
        return { ok: true, data };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },
  };
});
