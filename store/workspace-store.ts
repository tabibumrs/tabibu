/**
 * UI state for the patient-chart workspace (the right-rail slide-in panels +
 * the "Move in queue" modal). Decoupled into its own store so the header's
 * "Move in queue" action (built in the screen config) and PatientWorkspace's
 * modal can both drive it without prop drilling. Reset when leaving the chart.
 */
import { create } from "zustand";

export type ChartPanel = "orders" | "note" | "forms" | "vitals" | null;

interface ChartWorkspaceState {
  panel: ChartPanel;
  moveOpen: boolean;
  open: (panel: ChartPanel) => void;
  close: () => void;
  setMoveOpen: (open: boolean) => void;
}

export const useWorkspaceStore = create<ChartWorkspaceState>((set) => ({
  panel: null,
  moveOpen: false,
  open: (panel) => set({ panel, moveOpen: false }),
  close: () => set({ panel: null }),
  setMoveOpen: (moveOpen) => set({ moveOpen }),
}));
