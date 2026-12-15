import { create } from "zustand";
import { asyncStorage } from "@/lib/async-storage";
import type { UISettings, RailPosition } from "@/types/ui-settings";
import type { ScreenModule } from "@/lib/modules";

const BASE_MODULES: readonly ScreenModule[] = ["dashboard", "settings"];
const STORAGE_PREFIX = "tabibu-ui-settings:";

function defaultSettings(modules: readonly ScreenModule[] = []): UISettings {
  return {
    sidebarPinned: false,
    starred: [...new Set([...BASE_MODULES, ...modules])],
    railPosition: undefined,
    colorSchemePreference: "system",
    accentTheme: "violet",
    diagnosticsEnabled: false,
    crashReportsEnabled: false,
    encryptionEnabled: true,
  };
}

async function loadSettings(profileId: string): Promise<UISettings | null> {
  try {
    const raw = await asyncStorage.getItem(STORAGE_PREFIX + profileId);
    return raw ? (JSON.parse(raw) as UISettings) : null;
  } catch {
    return null;
  }
}

/** Drops a `railPosition` that doesn't match the current shape (e.g. the
 * old `topFraction`-based one) so it stops lingering in storage — the
 * runtime guard in action-button.tsx only stops it from being *used*. */
function sanitizeRailPosition(
  position: RailPosition | undefined,
): RailPosition | undefined {
  if (
    position &&
    typeof position === "object" &&
    Number.isFinite((position as { offsetY?: unknown }).offsetY)
  ) {
    return position;
  }
  return undefined;
}

function saveSettings(profileId: string | null, settings: UISettings) {
  if (!profileId) return;
  asyncStorage
    .setItem(STORAGE_PREFIX + profileId, JSON.stringify(settings))
    .catch(() => {});
}

interface UIState extends UISettings {
  /** Which profile the in-memory state below belongs to. Null pre-auth. */
  activeProfileId: string | null;

  /** Swaps in a profile's saved UI prefs on sign-in/switch — each profile
   * keeps its own rail customization. `seedModules` only seeds starred
   * modules the first time a profile is seen; once saved, prefs are trusted
   * as-is even if privileges later grant new modules. */
  loadForProfile: (
    profileId: string,
    seedModules?: ScreenModule[],
  ) => Promise<void>;
  /** Resets in-memory state to a neutral default — called on sign-out. */
  clearActiveProfile: () => void;
  /** Deletes a profile's saved UI prefs — called when a profile is removed. */
  forgetProfile: (profileId: string) => void;
  /** Resets all persisted UI prefs for the active profile back to app
   * defaults, in memory and storage immediately. User-triggered (Settings →
   * General → "Reset Default") as a general escape hatch for stale
   * persisted values, beyond whatever's already guarded at read sites. */
  resetSettings: () => void;

  setSidebarPinned: (pinned: boolean) => void;
  toggleSidebarPinned: () => void;

  star: (module: ScreenModule) => void;
  unstar: (module: ScreenModule) => void;
  toggleStar: (module: ScreenModule) => void;
  isStarred: (module: ScreenModule) => boolean;

  /** Re-seeds starred modules from the active profile's CASL ability — only
   * meaningful for a profile with no saved prefs yet, see loadForProfile. */
  setStarredFromAbility: (modules: ScreenModule[]) => void;

  setRailPosition: (position: RailPosition) => void;

  setColorSchemePreference: (pref: UISettings["colorSchemePreference"]) => void;
  setAccentTheme: (theme: UISettings["accentTheme"]) => void;
  setDiagnosticsEnabled: (enabled: boolean) => void;
  setCrashReportsEnabled: (enabled: boolean) => void;
  setEncryptionEnabled: (enabled: boolean) => void;

  // Ephemeral — not persisted
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;


  /**
   * Background operations in flight (pull-to-refresh, etc.) — a registry,
   * not a boolean, since several can be active at once; the host morphs its
   * label through whichever are active. Keyed by a caller-supplied stable
   * id (e.g. `useId()`) so each source updates/removes only its own entry.
   *
   * Lives here rather than on the scroll view because a scroll view's
   * native `RefreshControl` renders underneath the floating tab bar/header
   * (always-painted-over siblings in app/(tabs)/_layout.tsx) — lifting the
   * indicator out to an app-root host is the only fix; each scroll view
   * still wires its real `RefreshControl` for the gesture, just with its
   * own chrome hidden.
   */
  operations: RefreshOperation[];
  showRefreshOperation: (id: string, label?: string) => void;
  hideRefreshOperation: (id: string) => void;

  /**
   * The global sheet's page stacks — one per mounted SheetHost; the last
   * entry is on screen. Pure state: SheetHost
   * (components/sheets/sheet-host.tsx) presents/dismisses the native sheet
   * from it, and lib/sheets/runtime.ts is the calling API. Ephemeral on
   * purpose: a stack never outlives its screen, and multi-step forms keep
   * their data in draft-store, not here.
   */
  sheetStacks: Record<string, SheetEntry[]>;
  /** Which way the last change moved — drives the page slide direction. */
  sheetDirection: Record<string, "forward" | "back">;
  /** Mounted hosts, most recently focused last. `sheets.open` targets the
   * last one — the screen the user is looking at. */
  sheetHosts: string[];

  registerSheetHost: (hostId: string) => void;
  unregisterSheetHost: (hostId: string) => void;
  focusSheetHost: (hostId: string) => void;
  /** Replaces the host's stack with a single page. */
  openSheet: (hostId: string, id: string, params?: SheetParams) => void;
  pushSheet: (hostId: string, id: string, params?: SheetParams) => void;
  /** Swaps the top page in place (a multi-step form resumed mid-way going
   * back past where it was opened). */
  replaceSheet: (
    hostId: string,
    id: string,
    params?: SheetParams,
    direction?: "forward" | "back",
  ) => void;
  popSheet: (hostId: string) => void;
  /** Pops until `depth` pages remain (≥ 1). */
  popSheetTo: (hostId: string, depth: number) => void;
  clearSheet: (hostId: string) => void;
}

export type SheetParams = Record<string, string | undefined>;

export interface SheetEntry {
  /** Unique per push — the same page pushed twice is two entries. */
  key: string;
  /** A registered sheet page id (lib/sheets/registry.ts). */
  id: string;
  params: SheetParams;
}

let nextSheetKey = 0;
const sheetEntry = (id: string, params: SheetParams = {}): SheetEntry => ({
  key: `${id}#${nextSheetKey++}`,
  id,
  params,
});

export interface RefreshOperation {
  id: string;
  /** Shown in the host's rotating label. Defaults to "Refreshing" when
   * omitted, so a caller that doesn't have anything more specific to say
   * still reads as doing something rather than blank. */
  label: string;
}

function persistCurrent(get: () => UIState) {
  const {
    activeProfileId,
    sidebarPinned,
    starred,
    railPosition,
    colorSchemePreference,
    accentTheme,
    diagnosticsEnabled,
    crashReportsEnabled,
    encryptionEnabled,
  } = get();
  saveSettings(activeProfileId, {
    sidebarPinned,
    starred,
    railPosition,
    colorSchemePreference,
    accentTheme,
    diagnosticsEnabled,
    crashReportsEnabled,
    encryptionEnabled,
  });
}

export const useUIStore = create<UIState>()((set, get) => ({
  ...defaultSettings(),
  activeProfileId: null,
  searchOpen: false,

  loadForProfile: async (profileId, seedModules) => {
    const saved = await loadSettings(profileId);
    if (!saved) {
      const settings = defaultSettings(seedModules);
      set({ ...settings, activeProfileId: profileId });
      saveSettings(profileId, settings);
      return;
    }
    const cleanRailPosition = sanitizeRailPosition(saved.railPosition);
    const settings = { ...saved, railPosition: cleanRailPosition };
    set({ ...settings, activeProfileId: profileId });
    // A stale/incompatible railPosition was just dropped — write the
    // corrected settings back so this is a one-time purge per profile, not
    // something re-filtered on every future load.
    if (cleanRailPosition !== saved.railPosition) {
      saveSettings(profileId, settings);
    }
  },
  clearActiveProfile: () =>
    set({ ...defaultSettings(), activeProfileId: null }),
  forgetProfile: (profileId) => {
    asyncStorage.removeItem(STORAGE_PREFIX + profileId).catch(() => {});
  },
  resetSettings: () => {
    const { activeProfileId } = get();
    const settings = defaultSettings();
    set({ ...settings, activeProfileId });
    saveSettings(activeProfileId, settings);
  },

  setSidebarPinned: (pinned) => {
    set({ sidebarPinned: pinned });
    persistCurrent(get);
  },
  toggleSidebarPinned: () => {
    set((s) => ({ sidebarPinned: !s.sidebarPinned }));
    persistCurrent(get);
  },

  star: (module) => {
    set((s) =>
      s.starred.includes(module) ? s : { starred: [...s.starred, module] },
    );
    persistCurrent(get);
  },
  unstar: (module) => {
    set((s) => ({ starred: s.starred.filter((m) => m !== module) }));
    persistCurrent(get);
  },
  toggleStar: (module) =>
    get().starred.includes(module) ? get().unstar(module) : get().star(module),
  isStarred: (module) => get().starred.includes(module),

  setStarredFromAbility: (modules) => {
    set({ starred: [...new Set([...BASE_MODULES, ...modules])] });
    persistCurrent(get);
  },

  setRailPosition: (position) => {
    set({ railPosition: position });
    persistCurrent(get);
  },

  setColorSchemePreference: (pref) => {
    set({ colorSchemePreference: pref });
    persistCurrent(get);
  },
  setAccentTheme: (theme) => {
    set({ accentTheme: theme });
    persistCurrent(get);
  },
  setDiagnosticsEnabled: (enabled) => {
    set({ diagnosticsEnabled: enabled });
    persistCurrent(get);
  },
  setCrashReportsEnabled: (enabled) => {
    set({ crashReportsEnabled: enabled });
    persistCurrent(get);
  },
  setEncryptionEnabled: (enabled) => {
    set({ encryptionEnabled: enabled });
    persistCurrent(get);
  },

  setSearchOpen: (open) => set({ searchOpen: open }),


  operations: [],
  showRefreshOperation: (id, label = "Refreshing") =>
    set((s) => ({
      operations: [...s.operations.filter((op) => op.id !== id), { id, label }],
    })),
  hideRefreshOperation: (id) =>
    set((s) => ({ operations: s.operations.filter((op) => op.id !== id) })),

  sheetStacks: {},
  sheetDirection: {},
  sheetHosts: [],

  registerSheetHost: (hostId) =>
    set((s) => ({
      sheetHosts: [...s.sheetHosts.filter((h) => h !== hostId), hostId],
    })),
  unregisterSheetHost: (hostId) =>
    set((s) => {
      const { [hostId]: _gone, ...sheetStacks } = s.sheetStacks;
      return {
        sheetHosts: s.sheetHosts.filter((h) => h !== hostId),
        sheetStacks,
      };
    }),
  focusSheetHost: (hostId) =>
    set((s) =>
      s.sheetHosts[s.sheetHosts.length - 1] === hostId
        ? s
        : { sheetHosts: [...s.sheetHosts.filter((h) => h !== hostId), hostId] },
    ),
  openSheet: (hostId, id, params) =>
    set((s) => ({
      sheetStacks: { ...s.sheetStacks, [hostId]: [sheetEntry(id, params)] },
      sheetDirection: { ...s.sheetDirection, [hostId]: "forward" },
    })),
  pushSheet: (hostId, id, params) =>
    set((s) => ({
      sheetStacks: {
        ...s.sheetStacks,
        [hostId]: [...(s.sheetStacks[hostId] ?? []), sheetEntry(id, params)],
      },
      sheetDirection: { ...s.sheetDirection, [hostId]: "forward" },
    })),
  replaceSheet: (hostId, id, params, direction = "forward") =>
    set((s) => {
      const stack = s.sheetStacks[hostId] ?? [];
      return {
        sheetStacks: {
          ...s.sheetStacks,
          [hostId]: [...stack.slice(0, -1), sheetEntry(id, params)],
        },
        sheetDirection: { ...s.sheetDirection, [hostId]: direction },
      };
    }),
  popSheet: (hostId) =>
    set((s) => {
      const stack = s.sheetStacks[hostId] ?? [];
      if (stack.length <= 1) return s;
      return {
        sheetStacks: { ...s.sheetStacks, [hostId]: stack.slice(0, -1) },
        sheetDirection: { ...s.sheetDirection, [hostId]: "back" },
      };
    }),
  popSheetTo: (hostId, depth) =>
    set((s) => {
      const stack = s.sheetStacks[hostId] ?? [];
      const keep = Math.max(1, depth);
      if (stack.length <= keep) return s;
      return {
        sheetStacks: { ...s.sheetStacks, [hostId]: stack.slice(0, keep) },
        sheetDirection: { ...s.sheetDirection, [hostId]: "back" },
      };
    }),
  clearSheet: (hostId) =>
    set((s) => ({ sheetStacks: { ...s.sheetStacks, [hostId]: [] } })),
}));

/** The host `sheets.open` would target right now. */
export function focusedSheetHost(): string | undefined {
  const { sheetHosts } = useUIStore.getState();
  return sheetHosts[sheetHosts.length - 1];
}
