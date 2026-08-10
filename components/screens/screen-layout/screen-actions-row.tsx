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
import { cn } from "@/lib/utils";
import type {
  ActionVariant,
  ScreenActionConfig,
  ScreenModule,
} from "@/types/screen-layout";
import { ACTION_BTN_SIZE, ACTION_GAP, PILL_HEIGHT } from "./constants";

function byOrder(a: ScreenActionConfig, b: ScreenActionConfig): number {
  return (a.order ?? 999) - (b.order ?? 999);
}

interface FitIconsResult {
  fitted: ScreenActionConfig[];
  overflow: ScreenActionConfig[];
}

/**
 * Capacity math for the icon-only pill — same greedy-fit-by-order shape as
 * DataActions' fitPrimaryActions, but with the opposite default: top-bar
 * actions are icon-only real estate every existing screen already relies on
 * filling, so an action is eligible for an inline slot unless explicitly
 * excluded (`primary: false` forces it straight to the ellipsis regardless
 * of space, same as DataActions treats a non-primary action). `hidden`
 * drops it from rendering entirely, same as DataRowFieldConfig.hidden.
 *
 * `maxVisible` (ScreenLayoutConfig.maxVisibleActions) is a second, width-
 * independent ceiling — without it, the width-fit pass alone will keep
 * consuming row space (at the tab strip's expense, see ScreenHeaderRow's
 * actionsMaxWidth) for every action that happens to fit. It combines with
 * the width capacity rather than replacing it: whichever is tighter wins.
 */
function fitIcons(
  actions: ScreenActionConfig[],
  maxWidth: number | undefined,
  maxVisible: number | undefined,
): FitIconsResult {
  const visible = actions.filter((a) => !a.hidden);
  const eligible = visible.filter((a) => a.primary !== false).sort(byOrder);
  const forcedOverflow = visible.filter((a) => a.primary === false);

  const countCapacity = maxVisible ?? Infinity;
  const slotWidth = ACTION_BTN_SIZE + ACTION_GAP;
  const widthCapacity =
    maxWidth == null
      ? Infinity
      : Math.max(0, Math.floor((maxWidth + ACTION_GAP) / slotWidth));

  const rawCapacity = Math.min(countCapacity, widthCapacity);
  const willOverflow =
    forcedOverflow.length > 0 || eligible.length > rawCapacity;
  // The ellipsis button occupies one icon-sized slot itself, so width
  // capacity (only — a count cap doesn't need a "make room" adjustment)
  // must reserve one slot whenever the ellipsis will actually appear.
  const iconCapacity = willOverflow
    ? Math.max(
        0,
        Math.min(
          countCapacity,
          widthCapacity === Infinity ? countCapacity : widthCapacity - 1,
        ),
      )
    : rawCapacity;

  const fitted = eligible.slice(0, iconCapacity);
  const overflow = [...eligible.slice(iconCapacity), ...forcedOverflow].sort(
    byOrder,
  );
  return { fitted, overflow };
}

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
  variant = "default",
  disabled,
  activeTab,
}: {
  onPress: (activeTab?: string) => void;
  icon: string;
  size?: number;
  accessibilityLabel: string;
  variant?: ActionVariant;
  disabled?: boolean;
  activeTab?: string;
}) {
  // One useThemeColor call per known variant, same shape as DataActions'
  // own variantColor map — hooks can't be called conditionally/per-variant.
  const variantColor: Record<ActionVariant, string> = {
    default: useThemeColor("foreground"),
    destructive: useThemeColor("destructive"),
  };
  // This row just executes onPress (forwarding activeTab, if it has one)
  // and renders whatever `icon` name it's given — it owns no animation/
  // async state itself. A caller wanting a spin (or any future verb)
  // toggles the icon string it passes in (e.g. "spin.arrow.clockwise" while
  // a promise it kicked off from onPress is in flight) — IconSymbol reacts
  // to that name change entirely on its own, see its own doc comment.
  return (
    <Tooltip>
      <TooltipTrigger
        onPress={disabled ? undefined : () => onPress(activeTab)}
        disabled={disabled}
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled }}
        className={cn(
          "items-center justify-center rounded-full",
          disabled && "opacity-50",
        )}
        style={{ height: ACTION_BTN_SIZE, width: ACTION_BTN_SIZE }}
      >
        <IconSymbol
          name={icon as any}
          size={size}
          color={variantColor[variant]}
        />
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

const ACTION_VARIANT_ROW_CLASS: Record<ActionVariant, string> = {
  default: "text-foreground",
  destructive: "text-destructive",
};

function EllipsisButton({
  actions,
  module,
  activeTab,
}: {
  actions: ScreenActionConfig[];
  module: ScreenModule;
  activeTab?: string;
}) {
  const variantColor: Record<ActionVariant, string> = {
    default: useThemeColor("foreground"),
    destructive: useThemeColor("destructive"),
  };
  return (
    <Popover>
      <PopoverTrigger
        className="items-center justify-center rounded-full"
        style={{ height: ACTION_BTN_SIZE, width: ACTION_BTN_SIZE }}
        accessibilityLabel="More actions"
      >
        <IconSymbol name="ellipsis" size={18} color={variantColor.default} />
      </PopoverTrigger>
      <PopoverContent align="end" side="bottom" className="w-56 p-1.5">
        {actions.map((a, i) => (
          <PopoverClose
            key={i}
            onPress={() => a.onPress(activeTab)}
            disabled={a.disabled}
            className={cn(
              "flex-row items-center gap-3 rounded-xl px-3 py-2.5 active:bg-accent/50",
              a.disabled && "opacity-50",
            )}
          >
            <IconSymbol
              name={resolveIcon(a, module, i) as any}
              size={17}
              color={variantColor[a.variant ?? "default"]}
            />
            <Text
              className={cn(
                "flex-1 text-[15px]",
                ACTION_VARIANT_ROW_CLASS[a.variant ?? "default"],
              )}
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
  /** ScreenLayoutConfig.maxVisibleActions, passed straight through — see
   * fitIcons' own doc comment for how it combines with `maxWidth`. */
  maxVisible?: number;
  /** ScreenLayoutContextValue.activeTab, forwarded to each action's onPress
   * — see ScreenActionConfig.onPress's own doc comment. Optional: a screen
   * with no tabs has none to give. */
  activeTab?: string;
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
  maxVisible,
  activeTab,
}: ScreenActionsRowProps) {
  if (!md) {
    if (hasSearch && searchExpanded) return null; // takeover owns the row
    if (hasSearch && searchTakeover) {
      return (
        <ActionsPillContainer>
          <ScreenSearchIdleButton onPress={onSearchPress} />
        </ActionsPillContainer>
      );
    }
    // Unmeasured (no maxWidth on this branch at all) — every eligible
    // action fits width-wise, only explicit `primary: false` actions and
    // anything beyond maxVisible are forced into the ellipsis, same
    // semantics as the md+ branch below.
    const { fitted, overflow } = fitIcons(actions, undefined, maxVisible);
    if (fitted.length === 0 && overflow.length === 0) return null;
    if (fitted.length === 1 && overflow.length === 0) {
      return (
        <ActionsPillContainer>
          <IconSlot
            onPress={fitted[0].onPress}
            icon={resolveIcon(fitted[0], module, 0)}
            accessibilityLabel={fitted[0].label}
            variant={fitted[0].variant}
            disabled={fitted[0].disabled}
            activeTab={activeTab}
          />
        </ActionsPillContainer>
      );
    }
    return (
      <ActionsPillContainer>
        <EllipsisButton
          actions={[...fitted, ...overflow].sort(byOrder)}
          module={module}
          activeTab={activeTab}
        />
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
    maxWidth == null ? undefined : Math.max(0, maxWidth - reserved);
  const { fitted: visible, overflow } = fitIcons(
    actions,
    actionsWidth,
    maxVisible,
  );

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
          variant={a.variant}
          disabled={a.disabled}
          activeTab={activeTab}
        />
      ))}
      {overflow.length > 0 ? (
        <EllipsisButton
          actions={overflow}
          module={module}
          activeTab={activeTab}
        />
      ) : null}
    </ActionsPillContainer>
  );
}
