/**
 * UI state for the patient-chart workspace (the right-rail slide-in panels +
 * the Actions menu). Decoupled into its own store so the hero "Actions" button
 * (built inside the screen config) and the right rail can both drive it without
 * prop drilling. Reset when leaving the chart.
 */
import { create } from "zustand";

export type ChartPanel = "orders" | "note" | "forms" | "vitals" | null;

interface ChartWorkspaceState {
  panel: ChartPanel;
  actionsOpen: boolean;
  open: (panel: ChartPanel) => void;
  close: () => void;
  setActions: (open: boolean) => void;
}

export const useChartWorkspace = create<ChartWorkspaceState>((set) => ({
  panel: null,
  actionsOpen: false,
  open: (panel) => set({ panel, actionsOpen: false }),
  close: () => set({ panel: null }),
  setActions: (actionsOpen) => set({ actionsOpen }),
}));
