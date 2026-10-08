import { Platform } from "react-native";
import type { ModuleGroup } from "@/lib/modules";

// ── Layout constants ─────────────────────────────────────────────────────────
// SIDEBAR_W is the COLLAPSED width — content padding never shifts when the rail
// expands, because the rail floats above the content. Re-exported from this
// package's index.ts so screens can compute matching padding.
export const PILL_MARGIN = 12;
export const SIDEBAR_W = 60;
export const SIDEBAR_EXPANDED_W = 236;
/** Height of the COLLAPSED mobile pill. Stays constant when the overflow menu
 * expands — external consumers pad content against this value. */
export const MOBILE_PILL_H = 56;
export const SEARCH_SIZE = 56;
export const SIDEBAR_RADIUS = 28;
export const SIDEBAR_RADIUS_EXPANDED = 24;
export const ICON_SIZE = 24;

export const IsIOS = Platform.OS === "ios";
export const IsAndroid = Platform.OS === "android";
export const isWeb = Platform.OS === "web";

export const GROUP_ORDER: ModuleGroup[] = [
  "Clinical",
  "Orders",
  "Diagnostics",
  "Finance",
  "Insights",
  "Administration",
  "System",
];

// ── Color helpers ────────────────────────────────────────────────────────────

export function navColors(dark: boolean) {
  return {
    inactive: dark ? "#ffff" : "#413F3D",
    label: dark ? "#e5e7eb" : "#413F3D",
    labelMuted: dark ? "#9C9CA1" : "#413F3D",
  };
}
