import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { UISettings, RailPosition } from "@/types/ui-settings";
import type { ScreenModule } from "@/lib/modules";
import {
  DEFAULT_DEPARTMENT,
  presetModules,
  type DepartmentCode,
} from "@/lib/departments";

interface UIState extends UISettings {
  setSidebarPinned: (pinned: boolean) => void;
  toggleSidebarPinned: () => void;

  star: (module: ScreenModule) => void;
  unstar: (module: ScreenModule) => void;
  toggleStar: (module: ScreenModule) => void;
  isStarred: (module: ScreenModule) => boolean;

  setDepartment: (code: DepartmentCode) => void;
  resetToPreset: () => void;

  setRailPosition: (position: RailPosition) => void;

  // Ephemeral — not persisted
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      sidebarPinned: false,
      starred: [...presetModules(DEFAULT_DEPARTMENT)],
      department: DEFAULT_DEPARTMENT,
      railPosition: undefined,
      searchOpen: false,

      setSidebarPinned: (pinned) => set({ sidebarPinned: pinned }),
      toggleSidebarPinned: () =>
        set((s) => ({ sidebarPinned: !s.sidebarPinned })),

      star: (module) =>
        set((s) =>
          s.starred.includes(module) ? s : { starred: [...s.starred, module] },
        ),
      unstar: (module) =>
        set((s) => ({ starred: s.starred.filter((m) => m !== module) })),
      toggleStar: (module) =>
        get().starred.includes(module)
          ? get().unstar(module)
          : get().star(module),
      isStarred: (module) => get().starred.includes(module),

      setDepartment: (code) =>
        set({ department: code, starred: [...presetModules(code)] }),
      resetToPreset: () =>
        set((s) => ({ starred: [...presetModules(s.department)] })),

      setRailPosition: (position) => set({ railPosition: position }),

      setSearchOpen: (open) => set({ searchOpen: open }),
    }),
    {
      name: "tabibu-ui-settings",
      storage: createJSONStorage(() => AsyncStorage),
      // Only persist the UISettings fields — searchOpen is ephemeral
      partialize: (state): UISettings => ({
        sidebarPinned: state.sidebarPinned,
        starred: state.starred,
        department: state.department,
        railPosition: state.railPosition,
      }),
    },
  ),
);
