import type { ReactNode } from "react";
import { Text, Pressable, Platform } from "react-native";
import { Glass } from "@/components/ui/glass";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Menu } from "@/components/ui/menu";
import { Tooltip } from "@/components/ui/tooltip";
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
 * DataActions' fitPrimaryActions, but opposite default: an action is
 * eligible for an inline slot unless `primary: false` forces it to overflow.
 * `hidden` drops it entirely. `maxVisible` is a second, width-independent
 * ceiling combined with the width capacity — whichever is tighter wins.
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
    <Glass
      interactive
      radius={PILL_HEIGHT / 2}
      fallbackClassName="bg-card border border-border"
      className="flex-row gap-0.5"
      style={{ height: PILL_HEIGHT, alignItems: "center" }}
    >
      {children}
    </Glass>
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
  // Owns no animation/async state itself — a caller wanting a spin (or any
  // verb) toggles the icon string it passes in (e.g.
  // "spin.arrow.clockwise"); IconSymbol reacts to that name change on its
  // own, see its own doc comment.
  return (
    <Tooltip label={accessibilityLabel}>
      <Tooltip.Trigger>
        <Pressable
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
        </Pressable>
      </Tooltip.Trigger>
      <Tooltip.Content>{accessibilityLabel}</Tooltip.Content>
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
    <Menu native={Platform.OS === "ios"}>
      <Menu.Trigger>
        <HapticPressable
          className="items-center justify-center rounded-full"
          style={{ height: ACTION_BTN_SIZE, width: ACTION_BTN_SIZE }}
          accessibilityLabel="More actions"
        >
          <IconSymbol name="ellipsis" size={18} color={variantColor.default} />
        </HapticPressable>
      </Menu.Trigger>
      <Menu.Content align="end" width={224}>
        {actions.map((a, i) => (
          <Menu.Item
            key={i}
            onSelect={() => a.onPress(activeTab)}
            disabled={a.disabled}
            variant={a.variant ?? "default"}
            label={a.label}
            systemImage={resolveIcon(a, module, i)}
            icon={
              <IconSymbol
                name={resolveIcon(a, module, i) as any}
                size={17}
                color={variantColor[a.variant ?? "default"]}
              />
            }
            className="rounded-xl px-3 py-2.5"
          >
            <Text
              className={cn(
                "text-[15px]",
                ACTION_VARIANT_ROW_CLASS[a.variant ?? "default"],
              )}
              numberOfLines={1}
            >
              {a.label}
            </Text>
          </Menu.Item>
        ))}
      </Menu.Content>
    </Menu>
  );
}

interface ScreenActionsRowProps {
  actions: ScreenActionConfig[];
  module: ScreenModule;
  md: boolean;
  hasSearch: boolean;
  /**
   * When true, search gets its own always-visible pill icon (with a
   * reserved width on md+) instead of living inside `actions`/the ellipsis —
   * see ScreenSearchConfig.takeover. `searchExpanded` takeover behavior
   * applies either way.
   */
  searchTakeover: boolean;
  searchExpanded: boolean;
  onSearchPress: () => void;
  /**
   * md+ only — width for this row, computed by ScreenHeaderRow (tabs get
   * first claim on space). `undefined` before first layout pass — falls
   * back to showing every action unclipped for that frame.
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
    // Unmeasured (no maxWidth here) — every eligible action fits width-wise;
    // only `primary: false` or beyond maxVisible overflow, same as md+ below.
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

  // md+: `maxWidth` comes from ScreenHeaderRow (tabs claim space first). The
  // search-idle button, if present, is reserved out of that width before
  // fitting `actions`; not flex:1, so this never competes with the tab strip.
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
