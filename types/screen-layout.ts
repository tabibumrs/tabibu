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
  /** Signed percentage change — positive = green, negative = red, 0 = neutral. */
  change?: number;
  /** SF Symbol name for a small leading icon. */
  icon?: string;
}

export interface ScreenTabConfig {
  id: string;
  label: string;
  /** Extra query params applied to the URL — and to that tab's own
   * ctx.filterValues entry — whenever this tab becomes active. Supports
   * more than one key, so a tab can imply several params at once. Owned by
   * the tab's own config entry (not a separate side-map or a prop threaded
   * through the tab's body) so "what does this tab imply" has one place to
   * look, and so switching tabs is the single place that sets it — nothing
   * else should be setting these same query keys by other means. */
  presetParams?: QueryParams;
}

export type ActionVariant = "default" | "destructive";

export interface ScreenActionConfig {
  /** Accessibility label + popover-menu row text. Never rendered as visible top-bar text — actions are icon-only. */
  label: string;
  /**
   * `activeTab` is ScreenLayoutContextValue.activeTab, passed through when
   * the action is rendered from a context that has one — e.g. a "Refresh"
   * action wanting to refresh only the tab currently in view rather than
   * every tab. Optional and often unused: not every action cares, and
   * tabless screens (or invocations from an ellipsis-menu row) have no
   * meaningful value to give ("" is ScreenLayoutContextValue's own
   * documented "no tabs" sentinel).
   */
  onPress: (activeTab?: string) => void;
  /**
   * SF Symbol name. Falls back to the module's `quickAction.sfSymbol` ONLY
   * for the first action in the array — later actions with no explicit icon
   * fall back to a generic glyph.
   */
  icon?: string;
  /**
   * Eligible for inline visible rendering as a text link (e.g. "Resume
   * encounter", or a future "Install") on md+, instead of always collapsing
   * into the ellipsis. Any number of actions can be primary — which ones
   * actually render inline depends on available width (greedy fit sorted by
   * `order`, see DataActions), same "declare intent, let capacity math
   * decide what fits" shape as DataRow's persistent fields. Non-primary
   * actions always go straight to the ellipsis, regardless of space.
   */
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
  /**
   * When true, search gets its own always-visible icon in the actions pill
   * (and reserves space for it on md+) — for screens whose main purpose is
   * search. When false/omitted (default), search instead becomes an
   * ordinary entry in `actions`, sharing the same overflow-to-ellipsis
   * treatment as the screen's other actions — appropriate when search is
   * just one of several equally useful actions, not the screen's primary
   * purpose (e.g. the patients list). Either way, pressing it triggers the
   * same search-input row take-over.
   */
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
  /**
   * Per-field overrides merged onto an inferred field (keyed by
   * FilterOption.field), for cases inference alone can't handle — e.g. an
   * id-typed filter (department_id, visit_type_id) that should render as a
   * Select of pre-fetched reference options rather than a raw number input
   * the user would have to guess an id for. Ignored when `fields` is set
   * (that already skips inference entirely).
   */
  fieldOverrides?: FieldOverrides;
}

export interface ScreenLayoutConfig {
  module: ScreenModule;
  title: string;
  /** One-line description under the title (e.g. "Manage and search patient records"). */
  subtitle?: string;
  /** Background image behind the header. Defaults to partial-react-logo.png. */
  headerImage?: ImageSourcePropType;
  /** expo-image blurRadius applied to headerImage. @default 20 */
  headerBlur?: number;
  /** Top-bar actions — rendered icon-only, collapsing to an ellipsis menu when there isn't room. */
  actions?: ScreenActionConfig[];
  /**
   * Caps how many `actions` render inline in the top-bar pill, independent
   * of available width — ScreenActionsRow's width-fit pass would otherwise
   * keep consuming space (at the tab strip's expense) for every eligible
   * action that fits. Whatever's beyond this count always collapses into
   * the overflow ellipsis, same as an action that doesn't fit or one marked
   * `primary: false`. Actions already excluded via `hidden` don't count
   * against this cap. @default undefined — no cap, width alone decides.
   */
  maxVisibleActions?: number;
  /** Declares a search affordance in the top bar's action area — animates an input into view on press. */
  search?: ScreenSearchConfig;
  /**
   * Optional sticky content rendered between the top bar and the collapsible
   * cards area (e.g. a patient bio strip on the chart screen). Not animated —
   * stays visible even when the hero collapses.
   */
  headerExtra?: ReactNode;
  /** Explicit height of headerExtra to ensure the expanded hero container does not clip it. */
  headerExtraHeight?: number;
  summaryCards?: SummaryCardConfig[];
  tabs?: ScreenTabConfig[];
  /** Filter/sort schema, keyed by tab id — "" for a screen with no tabs
   * (the same implicit key ScreenLayoutContextValue.activeTab already uses
   * when there are no tabs). Presence of this field (even with an empty
   * per-tab entry) always mounts the filter BottomSheet; button visibility
   * is separately gated on the active tab's entry having actual content. */
  filters?: Record<string, ScreenFilterConfig>;
  /** When true, the top bar renders a blur-pill back button instead of the title. */
  showBack?: boolean;
  /** Label for the back button. @default "Back" */
  backLabel?: string;
}
