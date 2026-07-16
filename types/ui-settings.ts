import type { ScreenModule } from "@/lib/modules";

/** Persisted position of the draggable chart-action rail. */
export interface RailPosition {
  /** Which screen edge the rail is docked to. */
  side: "left" | "right";
  /** Top-left corner Y as a fraction of screen height (0–1), so it adapts to any screen size. */
  topFraction: number;
}

export interface UISettings {
  sidebarPinned: boolean;
  /**
   * Modules pinned to the rail by the user, in display order. Seeded from the
   * active profile's CASL privileges on sign-in (store/session-store.ts
   * `applyProfile`) — see lib/auth/profile.ts for why there's no department
   * concept driving this anymore.
   */
  starred: ScreenModule[];
  /** Where the user parked the floating chart-action rail. */
  railPosition?: RailPosition;
  /** Overrides the device color scheme. 'system' follows the OS default. */
  colorSchemePreference: "light" | "dark" | "system";
  /** Brand accent palette applied via Uniwind.updateCSSVariables at runtime. */
  accentTheme: "violet" | "lavender" | "mint" | "sky";
  /** Whether to send anonymous diagnostics to improve the app. */
  diagnosticsEnabled: boolean;
  /** Whether to send automatic crash reports. */
  crashReportsEnabled: boolean;
  /** Whether to encrypt locally-stored patient data. */
  encryptionEnabled: boolean;
}
