/**
 * Route store — the current top-level module/tab (see
 * lib/modules.ts's own activeModuleFromPathname), as a plain global rather
 * than React state. Exists so a store (not a component — can't call
 * usePathname()) can synchronously answer "is the user currently looking at
 * module X" — e.g. store/patients-store.ts's realtime handler uses this to
 * decide whether an update needs a toast or can just patch state silently.
 * Kept separate from store/ui-store.ts, which mixes persisted preferences
 * with ephemeral flags — this is purely ephemeral, updated on every
 * navigation, and single-purpose.
 */
import { create } from "zustand";

interface RouteState {
  activeModule: string;
  setActiveModule: (module: string) => void;
}

export const useRouteStore = create<RouteState>((set) => ({
  activeModule: "index",
  setActiveModule: (activeModule) => set({ activeModule }),
}));
