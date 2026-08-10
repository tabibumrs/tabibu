import { create } from "zustand";
import { asyncStorage } from "@/lib/async-storage";
import type { UISettings, RailPosition } from "@/types/ui-settings";
import type { ScreenModule } from "@/lib/modules";
import type { FormContext } from "@/types/forms";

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

function saveSettings(profileId: string | null, settings: UISettings) {
  if (!profileId) return;
  asyncStorage
    .setItem(STORAGE_PREFIX + profileId, JSON.stringify(settings))
    .catch(() => {});
}

interface UIState extends UISettings {
  /** Which profile the in-memory state below belongs to. Null pre-auth. */
  activeProfileId: string | null;

  /**
   * Swaps in a profile's saved UI prefs (rail stars, pin, position) as the
   * active in-memory state. Called by store/session-store.ts `applyProfile`
   * on every sign-in/switch — each profile keeps its own rail customization,
   * since two profiles can be entirely different accounts at different
   * hospitals. `seedModules` (the profile's privilege-derived default
   * modules) only applies the first time this profile is ever seen — once a
   * profile has saved prefs, those are trusted as-is, even if privileges
   * later grant new modules (the user can star those manually).
   */
  loadForProfile: (
    profileId: string,
    seedModules?: ScreenModule[],
  ) => Promise<void>;
  /** Resets in-memory state to a neutral default — called on sign-out. */
  clearActiveProfile: () => void;
  /** Deletes a profile's saved UI prefs — called when a profile is removed. */
  forgetProfile: (profileId: string) => void;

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

  /** Set by lib/forms/runtime.ts's forms.open() for a "sheet"-presentation
   * form — read by components/forms/global-form-sheet-host.tsx, mounted
   * once at the app root, so a sheet-mode form can be triggered from
   * anywhere without navigating (no URL change, no back-stack entry). */
  activeFormSheet: { formId: string; context: FormContext } | null;
  openFormSheet: (formId: string, context: FormContext) => void;
  closeFormSheet: () => void;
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
    const settings = saved ?? defaultSettings(seedModules);
    set({ ...settings, activeProfileId: profileId });
    if (!saved) saveSettings(profileId, settings);
  },
  clearActiveProfile: () =>
    set({ ...defaultSettings(), activeProfileId: null }),
  forgetProfile: (profileId) => {
    asyncStorage.removeItem(STORAGE_PREFIX + profileId).catch(() => {});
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

  activeFormSheet: null,
  openFormSheet: (formId, context) => set({ activeFormSheet: { formId, context } }),
  closeFormSheet: () => set({ activeFormSheet: null }),
}));
