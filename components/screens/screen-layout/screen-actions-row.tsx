import type { ReactNode } from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import { AdaptiveView } from "@/components/ui/adaptive-view";
import { IconSymbol } from "@/components/ui/icon-symbol";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverClose,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { useThemeColor } from "@/hooks/use-theme-color";
import { resolveIcon } from "@/components/shared/resolve-icon";
import type { ScreenActionConfig, ScreenModule } from "@/types/screen-layout";
import { ACTION_BTN_SIZE, ACTION_GAP, PILL_HEIGHT } from "./constants";

/**
 * One shared blur-pill container for the whole action row — matches the
 * native iOS Photos toolbar reference: a single rounded capsule holding
 * several plain icons, not one separate circle per icon.
 */
function ActionsPillContainer({ children }: { children: ReactNode }) {
  return (
    <View
      className="flex-row items-center rounded-full border border-border overflow-hidden relative"
      style={{ height: PILL_HEIGHT, gap: ACTION_GAP }}
    >
      <AdaptiveView
        style={StyleSheet.absoluteFillObject}
        blurIntensity={80}
        activate={Platform.OS !== "android"}
        className="bg-card"
        glassEffect="regular"
        opacity={1}
      />
      {children}
    </View>
  );
}

function IconSlot({
  onPress,
  icon,
  size = 17,
  accessibilityLabel,
}: {
  onPress: () => void;
  icon: string;
  size?: number;
  accessibilityLabel: string;
}) {
  const iconColor = useThemeColor("foreground");
  return (
    <Tooltip>
      <TooltipTrigger
        onPress={onPress}
        accessibilityLabel={accessibilityLabel}
        className="items-center justify-center rounded-full"
        style={{ height: ACTION_BTN_SIZE, width: ACTION_BTN_SIZE }}
      >
        <IconSymbol name={icon as any} size={size} color={iconColor} />
      </TooltipTrigger>
      <TooltipContent>{accessibilityLabel}</TooltipContent>
    </Tooltip>
  );
}

export function ScreenSearchIdleButton({ onPress }: { onPress: () => void }) {
  return (
    <IconSlot
      onPress={onPress}
      icon="magnifyingglass"
      accessibilityLabel="Search"
    />
  );
}

function EllipsisButton({
  actions,
  module,
}: {
  actions: ScreenActionConfig[];
  module: ScreenModule;
}) {
  const iconColor = useThemeColor("foreground");
  return (
    <Popover>
      <PopoverTrigger
        className="items-center justify-center rounded-full"
        style={{ height: ACTION_BTN_SIZE, width: ACTION_BTN_SIZE }}
        accessibilityLabel="More actions"
      >
        <IconSymbol name="ellipsis" size={18} color={iconColor} />
      </PopoverTrigger>
      <PopoverContent align="end" side="bottom" className="w-56 p-1.5">
        {actions.map((a, i) => (
          <PopoverClose
            key={i}
            onPress={a.onPress}
            className="flex-row items-center gap-3 rounded-xl px-3 py-2.5 active:bg-accent/50"
          >
            <IconSymbol
              name={resolveIcon(a, module, i) as any}
              size={17}
              color={iconColor}
            />
            <Text
              className="flex-1 text-[15px] text-foreground"
              numberOfLines={1}
            >
              {a.label}
            </Text>
          </PopoverClose>
        ))}
      </PopoverContent>
    </Popover>
  );
}

interface ScreenActionsRowProps {
  actions: ScreenActionConfig[];
  module: ScreenModule;
  md: boolean;
  hasSearch: boolean;
  /**
   * When true, search gets its own always-visible pill icon (and, on md+, a
   * reserved width) instead of living inside `actions`/the ellipsis — see
   * ScreenSearchConfig.takeover's own doc comment. The `searchExpanded`
   * row-takeover behavior below applies either way, regardless of which
   * affordance triggered it.
   */
  searchTakeover: boolean;
  searchExpanded: boolean;
  onSearchPress: () => void;
  /**
   * md+ only — width available for this row, computed by ScreenHeaderRow
   * from the row's own measured width (tabs get first claim on space, this
   * gets whatever's left). `undefined` before the first layout pass — falls
   * back to showing every action unclipped for that one frame.
   */
  maxWidth?: number;
}

export function ScreenActionsRow({
  actions,
  module,
  md,
  hasSearch,
  searchTakeover,
  searchExpanded,
  onSearchPress,
  maxWidth,
}: ScreenActionsRowProps) {
  // Lower order first, default 999 — lets a caller (e.g. the filter button)
  // guarantee a fixed position regardless of where it was concatenated into
  // the `actions` array.
  const sortedActions = [...actions].sort(
    (a, b) => (a.order ?? 999) - (b.order ?? 999),
  );

  if (!md) {
    if (hasSearch && searchExpanded) return null; // takeover owns the row
    if (hasSearch && searchTakeover) {
      return (
        <ActionsPillContainer>
          <ScreenSearchIdleButton onPress={onSearchPress} />
        </ActionsPillContainer>
      );
    }
    if (sortedActions.length === 0) return null;
    if (sortedActions.length === 1) {
      return (
        <ActionsPillContainer>
          <IconSlot
            onPress={sortedActions[0].onPress}
            icon={resolveIcon(sortedActions[0], module, 0)}
            accessibilityLabel={sortedActions[0].label}
          />
        </ActionsPillContainer>
      );
    }
    return (
      <ActionsPillContainer>
        <EllipsisButton actions={sortedActions} module={module} />
      </ActionsPillContainer>
    );
  }

  // md+: `maxWidth` comes from ScreenHeaderRow (tabs get first claim on
  // available space; this is whatever's left). The search-idle button (if
  // present) is fixed-size and reserved out of that width before computing
  // how many `actions` buttons fit; the remainder (if any) overflows to the
  // ellipsis. Not flex:1 — sized to content, capped at maxWidth, so it never
  // competes with the tab strip for space.
  const showSearchIdle = hasSearch && searchTakeover && !searchExpanded;
  const reserved = showSearchIdle ? ACTION_BTN_SIZE + ACTION_GAP : 0;
  const actionsWidth =
    maxWidth == null ? null : Math.max(0, maxWidth - reserved);
  const capacity =
    actionsWidth == null
      ? sortedActions.length
      : Math.floor(
          (actionsWidth + ACTION_GAP) / (ACTION_BTN_SIZE + ACTION_GAP),
        );
  const overflowing = capacity < sortedActions.length;
  const visibleCount = overflowing
    ? Math.max(0, capacity - 1)
    : sortedActions.length;
  const visible = sortedActions.slice(0, visibleCount);
  const overflow = overflowing ? sortedActions.slice(visibleCount) : [];

  const hasAnyContent =
    showSearchIdle || visible.length > 0 || overflow.length > 0;
  if (!hasAnyContent) return null;

  return (
    <ActionsPillContainer>
      {showSearchIdle ? (
        <ScreenSearchIdleButton onPress={onSearchPress} />
      ) : null}
      {visible.map((a, i) => (
        <IconSlot
          key={i}
          onPress={a.onPress}
          icon={resolveIcon(a, module, i)}
          accessibilityLabel={a.label}
        />
      ))}
      {overflow.length > 0 ? (
        <EllipsisButton actions={overflow} module={module} />
      ) : null}
    </ActionsPillContainer>
  );
}
