import type { SharedValue } from "react-native-reanimated";

/** One row in the expanded overflow menu. Deliberately generic — `id` is
 * typed as `string` rather than `ScreenModule` so this primitive doesn't
 * import from `lib/modules`, keeping it reusable by any caller that has a
 * list of icon+label entries to reveal. */
export interface OverflowMenuItem {
  id: string;
  /** IconSymbol name — e.g. `MODULE_REGISTRY[id].sfSymbol`. */
  icon: string;
  label: string;
}

export interface ExpandedMenuItemProps {
  item: OverflowMenuItem;
  index: number;
  /** 0 = collapsed, 1 = fully expanded. Drives the staggered entrance. */
  animationProgress: SharedValue<number>;
  totalItems: number;
  isSelected: boolean;
  onPress: () => void;
  /** Caller-supplied so this stays theme-agnostic — see floating-tab-bar's
   * own `useThemeColor("primary")` / `navColors(dark)` pairing. */
  activeColor: string;
  inactiveColor: string;
}
