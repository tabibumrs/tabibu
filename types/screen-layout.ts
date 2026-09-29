import type { ReactNode } from "react";
import type { ImageSourcePropType } from "react-native";
import type { ScreenModule } from "@/lib/modules";
import type { FilterOption, SortOption } from "@/types/api";
import type { FieldConfig, FieldOverrides } from "@/components/ui/dynamic-form";
import type { QueryParams } from "@/lib/api/http-client";
// ScreenModule is derived from the central registry — not defined here.
export type { ScreenModule } from "@/lib/modules";

export interface SummaryCardConfig {
  id: string;
  title: string;
  value: string | number;
  subtitle?: string;
  change?: number;
  icon?: string;
}

export interface ScreenTabConfig {
  id: string;
  label: string;
  presetParams?: QueryParams;
}

export type ActionVariant = "default" | "destructive";

export interface ScreenActionConfig {
  /** Accessibility label + popover-menu row text. Never rendered as visible top-bar text — actions are icon-only. */
  label: string;
  /** `activeTab` is passed through when available (e.g. so "Refresh" only
   * refreshes the visible tab); "" is the documented "no tabs" sentinel. */
  onPress: (activeTab?: string) => void;
  /** SF Symbol name. Only the first action falls back to the module's
   * `quickAction.sfSymbol`; later actions without one get a generic glyph. */
  icon?: string;
  /** Eligible for inline rendering as a text link on md+ instead of always
   * collapsing to the ellipsis — actual fit is decided by available width
   * (greedy, sorted by `order`), not guaranteed. Non-primary always goes to
   * the ellipsis. */
  primary?: boolean;
  /** Sort order among primary actions for the width-fit pass, and among
   * overflowed actions inside the ellipsis — lower first, default 999. */
  order?: number;
  disabled?: boolean;
  /** Excluded from rendering entirely — same purpose as
   * DataRowFieldConfig.hidden, e.g. an action gated behind a permission
   * the caller checks before building the actions array. */
  hidden?: boolean;
  /** @default "default" */
  variant?: ActionVariant;
}

export interface ScreenSearchConfig {
  placeholder?: string;
  onSearch?: (q: string) => void;
  /** True: search gets its own always-visible icon (screen's main purpose
   * is search). False/omitted: search is an ordinary `actions` entry
   * subject to the same overflow rules (e.g. patients list). Either way,
   * pressing it triggers the same search-input takeover. */
  takeover?: boolean;
}

/** Filter/sort schema for one tab's worth of a list screen — pure schema,
 * no applied state (applied values live in ScreenLayoutContextValue's
 * filterValues, keyed the same way as ScreenLayoutConfig.filters). */
export interface ScreenFilterConfig {
  /** From ListOptions.filters — never the meta. */
  options?: FilterOption[];
  /** From ListOptions.sort_fields. */
  sortFields?: SortOption[];
  /** Explicit override — skips inference from options/sortFields entirely when present. */
  fields?: FieldConfig[];
  /** Per-field overrides merged onto an inferred field (keyed by
   * FilterOption.field) — e.g. rendering an id-typed filter as a Select of
   * reference options instead of a raw number input. Ignored when `fields`
   * is set. */
  fieldOverrides?: FieldOverrides;
}

export interface ScreenLayoutConfig {
  module: ScreenModule;
  title: string;
  /** One-line description under the title (e.g. "Manage and search patient records"). */
  subtitle?: string;
  /** The screen's own backdrop — the scroll content area, the tab
   * container (tabbed screens), and the header's fade-to-background
   * gradient all paint this color. Defaults to the global theme
   * "background" token when omitted. */
  backgroundColor?: string;
  /** Background image behind the header. Defaults to partial-react-logo.png. */
  headerImage?: ImageSourcePropType;
  /** expo-image blurRadius applied to headerImage. @default 20 */
  headerBlur?: number;
  /** Top-bar actions — rendered icon-only, collapsing to an ellipsis menu when there isn't room. */
  actions?: ScreenActionConfig[];
  /** Caps inline actions regardless of available width — otherwise the
   * width-fit pass keeps consuming space at the tab strip's expense.
   * `hidden` actions don't count against the cap. @default undefined (no cap) */
  maxVisibleActions?: number;
  /** Declares a search affordance in the top bar's action area — animates an input into view on press. */
  search?: ScreenSearchConfig;
  /** Sticky content between the top bar and collapsible cards area (e.g.
   * patient bio strip). Not animated — stays visible when the hero collapses. */
  headerExtra?: ReactNode;
  /** Explicit height of headerExtra to ensure the expanded hero container does not clip it. */
  headerExtraHeight?: number;
  summaryCards?: SummaryCardConfig[];
  tabs?: ScreenTabConfig[];
  /** Filter/sort schema keyed by tab id ("" when no tabs). Presence alone
   * (even an empty entry) mounts the filter BottomSheet; button visibility
   * is separately gated on that tab's entry having actual content. */
  filters?: Record<string, ScreenFilterConfig>;
  /** When true, the top bar renders a blur-pill back button instead of the title. */
  showBack?: boolean;
  /** Label for the back button. @default "Back" */
  backLabel?: string;
}
