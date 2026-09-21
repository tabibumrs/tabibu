import type { ScreenModule } from "@/lib/modules";

/** Persisted position of the draggable chart-action rail. Bound to the
 * right edge — no `side`, see `ActionButtonFloatBounds`'s own doc comment
 * for why. */
export interface RailPosition {
  /** Vertical offset from rest, in points (0 = rest, more negative = up).
   * Matches `ActionButtonFloatBounds`'s minTranslateY/maxTranslateY
   * coordinate system deliberately, so restoring is a plain clamp — not a
   * window-height fraction, which would drift on arbitrary heights. */
  offsetY: number;
}

export interface UISettings {
  sidebarPinned: boolean;
  /** Modules pinned to the rail, in display order. Seeded from the active
   * profile's CASL privileges on sign-in (session-store.ts `applyProfile`);
   * see lib/auth/profile.ts for why department no longer drives this. */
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
