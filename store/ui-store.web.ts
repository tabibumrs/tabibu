import { create } from "zustand";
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

function loadSettings(profileId: string): UISettings | null {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + profileId);
    return raw ? (JSON.parse(raw) as UISettings) : null;
  } catch {
    return null;
  }
}

function saveSettings(profileId: string | null, settings: UISettings) {
  if (!profileId) return;
  try {
    localStorage.setItem(STORAGE_PREFIX + profileId, JSON.stringify(settings));
  } catch {}
}

interface UIState extends UISettings {
  activeProfileId: string | null;
  loadForProfile: (profileId: string, seedModules?: ScreenModule[]) => Promise<void>;
  clearActiveProfile: () => void;
  forgetProfile: (profileId: string) => void;

  setSidebarPinned: (pinned: boolean) => void;
  toggleSidebarPinned: () => void;

  star: (module: ScreenModule) => void;
  unstar: (module: ScreenModule) => void;
  toggleStar: (module: ScreenModule) => void;
  isStarred: (module: ScreenModule) => boolean;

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
}

function persistCurrent(get: () => UIState) {
  const {
    activeProfileId, sidebarPinned, starred, railPosition,
    colorSchemePreference, accentTheme, diagnosticsEnabled, crashReportsEnabled, encryptionEnabled,
  } = get();
  saveSettings(activeProfileId, {
    sidebarPinned, starred, railPosition,
    colorSchemePreference, accentTheme, diagnosticsEnabled, crashReportsEnabled, encryptionEnabled,
  });
}

export const useUIStore = create<UIState>()((set, get) => ({
  ...defaultSettings(),
  activeProfileId: null,
  searchOpen: false,

  // localStorage is synchronous, but the action stays async to match
  // ui-store.ts's signature — session-store.web.ts awaits it either way.
  loadForProfile: async (profileId, seedModules) => {
    const saved = loadSettings(profileId);
    const settings = saved ?? defaultSettings(seedModules);
    set({ ...settings, activeProfileId: profileId });
    if (!saved) saveSettings(profileId, settings);
  },
  clearActiveProfile: () => set({ ...defaultSettings(), activeProfileId: null }),
  forgetProfile: (profileId) => {
    try {
      localStorage.removeItem(STORAGE_PREFIX + profileId);
    } catch {}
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
    get().starred.includes(module)
      ? get().unstar(module)
      : get().star(module),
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
}));
