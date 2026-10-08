import type { ComponentProps } from "react";
import type { ViewStyle } from "react-native";
import { EmptyState } from "@/components/ui/empty-state";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Text } from "@/components/ui/text";
import { useThemeColor } from "@/hooks/use-theme-color";

type IconSymbolName = ComponentProps<typeof IconSymbol>["name"];

export interface DataEmptyStateAction {
  label: string;
  icon?: IconSymbolName;
  onPress: () => void;
}

export interface DataEmptyStateProps {
  /** Whether the list is empty because a filter/search narrowed it to zero
   * rows, as opposed to the underlying data genuinely having nothing yet —
   * drives which icon/copy/action below renders. */
  filtered: boolean;
  /** Icon/title/description for the "nothing here at all" state (filtered
   * is false) — domain-specific, so title is the only required prop. */
  icon?: IconSymbolName;
  title: string;
  description?: string;
  /** Primary action offered in the "nothing here at all" state — e.g.
   * "New patient". Omit for a list with no create affordance (e.g. a
   * read-only queue). */
  action?: DataEmptyStateAction;
  /** Icon/title/description for the "filtered down to zero" state
   * (filtered is true) — same copy/icon works for almost every list, so
   * these all have sensible defaults. */
  filteredIcon?: IconSymbolName;
  filteredTitle?: string;
  filteredDescription?: string;
  /** Clears whatever filters/search produced zero rows. Omit to render the
   * filtered state with no action (rare — most lists can clear a filter). */
  onClearFilters?: () => void;
  clearFiltersLabel?: string;
  size?: "sm" | "default" | "lg";
}

/**
 * Row layout for both action buttons below, as a plain style object rather
 * than className utilities — `Glass`'s non-material fallback View (what
 * Android always renders, having no Liquid Glass) merges `fallbackClassName`
 * and `className` together via `cn()`/tailwind-merge, and on Android that
 * merge was silently dropping `items-center`/`justify-center`, leaving
 * content flex-start (mirrored to the visual right under this app's RTL
 * support) instead of centered. `style` bypasses that className pipeline
 * entirely and is applied directly by both of Glass's render paths (see
 * glass.tsx's own interactive/fallback branches), which is also the
 * pattern screen-title.tsx's own glass back button already uses.
 */
const buttonRowStyle: ViewStyle = {
  minWidth: 120,
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  paddingHorizontal: 4,
  paddingVertical: 4,
};

/**
 * Drop-in `ListEmptyComponent` for any `ScreenLayoutFlashList`/FlashList —
 * wraps `EmptyState` with the icon + title + description + action shape
 * every list screen in this app wants, so that shape is written once here
 * instead of duplicated at every call site (see
 * app/(tabs)/patients/index.tsx's `Patients()` for the pattern this was
 * lifted from). Picks between two states — "filtered to zero" vs
 * "genuinely empty" — since the right icon/copy/action differs for each
 * and a caller almost always has both to offer.
 *
 * The action button is deliberately built from `HapticPressable`
 * (`glass`/`interactive`), not `Button` — a standalone control sitting in
 * open content (not screen chrome) reads right as glass the same way
 * BackButtonPill/screen-title.tsx's own back button does.
 */
export function DataEmptyState({
  filtered,
  icon,
  title,
  description,
  action,
  filteredIcon = "magnifyingglass",
  filteredTitle = "No results found",
  filteredDescription = "Try adjusting your search or filters.",
  onClearFilters,
  clearFiltersLabel = "Clear filters",
  size = "sm",
}: DataEmptyStateProps) {
  const mutedForeground = useThemeColor("muted-foreground");
  const foreground = useThemeColor("foreground");
  const primaryForeground = useThemeColor("primary-foreground");

  const resolvedIcon = filtered ? filteredIcon : icon;
  const resolvedTitle = filtered ? filteredTitle : title;
  const resolvedDescription = filtered ? filteredDescription : description;
  const showClearFilters = filtered && !!onClearFilters;
  const showAction = !filtered && !!action;

  return (
    <EmptyState size={size}>
      <EmptyState.Header>
        {resolvedIcon ? (
          <EmptyState.Media variant="icon">
            <IconSymbol name={resolvedIcon} size={18} color={mutedForeground} />
          </EmptyState.Media>
        ) : null}
        <EmptyState.Title>{resolvedTitle}</EmptyState.Title>
        {resolvedDescription ? (
          <EmptyState.Description>{resolvedDescription}</EmptyState.Description>
        ) : null}
      </EmptyState.Header>
      {showClearFilters || showAction ? (
        <EmptyState.Content>
          {showClearFilters ? (
            <HapticPressable
              glass
              interactive
              radius={10}
              onPress={onClearFilters}
              style={buttonRowStyle}
              fallbackClassName="bg-card border border-border3"
            >
              <IconSymbol name="xmark.circle" size={16} color={foreground} />
              <Text weight="medium">{clearFiltersLabel}</Text>
            </HapticPressable>
          ) : action ? (
            <HapticPressable
              glass
              interactive
              radius={10}
              backgroundColor="primary"
              fallbackClassName="bg-primary"
              onPress={action.onPress}
              style={buttonRowStyle}
            >
              {action.icon ? (
                <IconSymbol
                  name={action.icon}
                  size={16}
                  color={primaryForeground}
                />
              ) : null}
              <Text weight="medium" className="text-primary-foreground">
                {action.label}
              </Text>
            </HapticPressable>
          ) : null}
        </EmptyState.Content>
      ) : null}
    </EmptyState>
  );
}
