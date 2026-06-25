import { create } from "zustand";
import type { UISettings, RailPosition } from "@/types/ui-settings";
import type { ScreenModule } from "@/lib/modules";
import {
  DEFAULT_DEPARTMENT,
  presetModules,
  type DepartmentCode,
} from "@/lib/departments";

const STORAGE_KEY = "tabibu-ui-settings";

function loadSettings(): Partial<UISettings> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<UISettings>) : {};
  } catch {
    return {};
  }
}

function saveSettings(state: UISettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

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

const saved = loadSettings();
const initialDepartment = saved.department ?? DEFAULT_DEPARTMENT;

export const useUIStore = create<UIState>()((set, get) => ({
  sidebarPinned: saved.sidebarPinned ?? false,
  starred: saved.starred ?? [...presetModules(initialDepartment)],
  department: initialDepartment,
  railPosition: saved.railPosition,
  searchOpen: false,

  setSidebarPinned: (pinned) =>
    set((s) => {
      saveSettings({ sidebarPinned: pinned, starred: s.starred, department: s.department, railPosition: s.railPosition });
      return { sidebarPinned: pinned };
    }),
  toggleSidebarPinned: () =>
    set((s) => {
      const sidebarPinned = !s.sidebarPinned;
      saveSettings({ sidebarPinned, starred: s.starred, department: s.department, railPosition: s.railPosition });
      return { sidebarPinned };
    }),

  star: (module) =>
    set((s) => {
      if (s.starred.includes(module)) return s;
      const starred = [...s.starred, module];
      saveSettings({ sidebarPinned: s.sidebarPinned, starred, department: s.department, railPosition: s.railPosition });
      return { starred };
    }),
  unstar: (module) =>
    set((s) => {
      const starred = s.starred.filter((m) => m !== module);
      saveSettings({ sidebarPinned: s.sidebarPinned, starred, department: s.department, railPosition: s.railPosition });
      return { starred };
    }),
  toggleStar: (module) =>
    get().starred.includes(module) ? get().unstar(module) : get().star(module),
  isStarred: (module) => get().starred.includes(module),

  setDepartment: (code) =>
    set((s) => {
      const starred = [...presetModules(code)];
      saveSettings({ sidebarPinned: s.sidebarPinned, starred, department: code, railPosition: s.railPosition });
      return { department: code, starred };
    }),
  resetToPreset: () =>
    set((s) => {
      const starred = [...presetModules(s.department)];
      saveSettings({ sidebarPinned: s.sidebarPinned, starred, department: s.department, railPosition: s.railPosition });
      return { starred };
    }),

  setRailPosition: (position) =>
    set((s) => {
      saveSettings({ sidebarPinned: s.sidebarPinned, starred: s.starred, department: s.department, railPosition: position });
      return { railPosition: position };
    }),

  setSearchOpen: (open) => set({ searchOpen: open }),
}));
