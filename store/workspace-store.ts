/**
 * Workspace store — the user's personalised shell state.
 *
 * - `department`  : active department (drives the default rail preset).
 * - `starred`     : modules the user has pinned to their rail (design.md §5.2).
 *
 * Starred modules are seeded from the active department's preset and can be
 * extended/trimmed by the user. The rail (floating-tab-bar) reads from here,
 * intersected with CASL view-access. State is in-memory for the prototype;
 * swap in zustand `persist` once a storage adapter is chosen.
 */
import { create } from "zustand";
import type { ScreenModule } from "@/lib/modules";
import {
  DEFAULT_DEPARTMENT,
  presetModules,
  type DepartmentCode,
} from "@/lib/departments";

interface WorkspaceState {
  department: DepartmentCode;
  /** Pinned modules, in display order. dashboard/settings are pinned implicitly. */
  starred: ScreenModule[];

  setDepartment: (code: DepartmentCode) => void;
  star: (module: ScreenModule) => void;
  unstar: (module: ScreenModule) => void;
  toggleStar: (module: ScreenModule) => void;
  isStarred: (module: ScreenModule) => boolean;
  /** Reset stars back to the active department's preset. */
  resetToPreset: () => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  department: DEFAULT_DEPARTMENT,
  starred: [...presetModules(DEFAULT_DEPARTMENT)],

  setDepartment: (code) =>
    set({ department: code, starred: [...presetModules(code)] }),

  star: (module) =>
    set((s) =>
      s.starred.includes(module) ? s : { starred: [...s.starred, module] },
    ),

  unstar: (module) =>
    set((s) => ({ starred: s.starred.filter((m) => m !== module) })),

  toggleStar: (module) =>
    get().isStarred(module) ? get().unstar(module) : get().star(module),

  isStarred: (module) => get().starred.includes(module),

  resetToPreset: () => set((s) => ({ starred: [...presetModules(s.department)] })),
}));
