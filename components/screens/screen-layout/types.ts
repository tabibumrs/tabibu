import type { ImageSourcePropType } from "react-native";
import type { SelectOption } from "@/components/ui/select";
// ScreenModule is derived from the central registry — not defined here.
export type { ScreenModule } from "@/lib/modules";
import type { ScreenModule } from "@/lib/modules";

export interface SummaryCardConfig {
  id: string;
  title: string;
  value: string | number;
  subtitle?: string;
  /** Signed percentage change — positive = green, negative = red, 0 = neutral. */
  change?: number;
  /** SF Symbol name for a small leading icon. */
  icon?: string;
}

export interface ScreenTabConfig {
  id: string;
  label: string;
}

export interface ScreenActionConfig {
  label: string;
  onPress: () => void;
}

/**
 * Controls what appears in the right slot of the top bar.
 * - `"calendar"` — a date display + calendar icon button
 * - `"search"`   — an inline search input for filtering screen content
 * - `"both"`     — calendar button + search input side-by-side
 * - absent / undefined — nothing rendered in the right slot
 */
export type TopBarRightSlot =
  | { type: "calendar" }
  | { type: "search"; placeholder?: string; onSearch?: (q: string) => void }
  | { type: "both"; placeholder?: string; onSearch?: (q: string) => void }
  | { type: "select"; options?: SelectOption[]; onSelect?: (value: string) => void };

export interface ScreenLayoutConfig {
  module: ScreenModule;
  title: string;
  /** Background image behind the header. Defaults to partial-react-logo.png. */
  headerImage?: ImageSourcePropType;
  /** expo-image blurRadius applied to headerImage. @default 20 */
  headerBlur?: number;
  /** Solid fallback color shown behind the header image. */
  headerBackgroundColor?: { light: string; dark: string };
  /** Optional primary CTA button (e.g. "+ New Patient"). */
  action?: ScreenActionConfig;
  /** Optional right-side utility — calendar, search, both, or absent. */
  topBarRight?: TopBarRightSlot;
  summaryCards?: SummaryCardConfig[];
  tabs?: ScreenTabConfig[];
}
