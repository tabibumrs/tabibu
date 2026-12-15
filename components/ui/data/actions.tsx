import { Text, View, Platform } from "react-native";
import { Menu } from "@/components/ui/menu";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/utils";

/**
 * Color intent for a DataAction — like Button's `variant` but color-only:
 * actions are always text links or popover rows, never filled buttons. A
 * closed union (not a boolean) so more intents can be added later.
 */
export type DataActionVariant = "default" | "destructive";

const ACTION_VARIANT_LINK_CLASS: Record<DataActionVariant, string> = {
  default: "text-primary",
  destructive: "text-destructive",
};

const ACTION_VARIANT_ROW_CLASS: Record<DataActionVariant, string> = {
  default: "text-foreground",
  destructive: "text-destructive",
};

/**
 * A row/card-level action — generic, not DataRow-specific; DataGrid and
 * other non-data-row UIs reuse DataActions too.
 */
export interface DataAction<T> {
  /** Static, or a function of the row's own data (e.g. label depends on
   * row state) — resolved per-row via resolveLabel below. */
  label: string | ((data: T) => string);
  /** SF Symbol name, rendered only inside the ellipsis menu (a primary
   * action is text-only). Same static-or-per-row-function shape as `label`. */
  icon: string | ((data: T) => string);
  onPress: (data: T) => void;
  /** Eligible to render inline as a text link on md+ instead of collapsing
   * into the ellipsis; which ones actually fit is decided by greedy
   * width-fit sorted by `order` (see DataActions). Non-primary actions
   * always go to the ellipsis. */
  primary?: boolean;
  /** Sort order among primary actions for the width-fit pass, and among
   * overflowed actions inside the ellipsis — lower first, default 999. */
  order?: number;
  disabled?: boolean;
  /** Excludes the action entirely, e.g. gated behind a permission check
   * before building the actions array. */
  hidden?: boolean;
  /** Static, or a function of the row's own data (e.g. destructive only for
   * a locked record). @default "default" */
  variant?: DataActionVariant | ((data: T) => DataActionVariant);
}

const ACTION_GAP = 12;
// Action labels are short, predictable UI strings (unlike arbitrary field
// values), so a per-character estimate is precise enough — no per-action
// `width` override needed.
const CHAR_WIDTH = 7;
const ACTION_PADDING = 16;
const ELLIPSIS_WIDTH = 36;

/** Resolves a DataAction's label/icon for a given row — both can be a
 * static value or a function of that row's own data (see DataAction's own
 * doc comment). */
export function resolveLabel<T>(action: DataAction<T>, data: T): string {
  return typeof action.label === "function" ? action.label(data) : action.label;
}
export function resolveIcon<T>(action: DataAction<T>, data: T): string {
  return typeof action.icon === "function" ? action.icon(data) : action.icon;
}
export function resolveVariant<T>(
  action: DataAction<T>,
  data: T,
): DataActionVariant {
  return (
    (typeof action.variant === "function"
      ? action.variant(data)
      : action.variant) ?? "default"
  );
}

function estimateActionWidth(label: string): number {
  return label.length * CHAR_WIDTH + ACTION_PADDING;
}

export interface FitActionsResult<T> {
  fitted: DataAction<T>[];
  overflow: DataAction<T>[];
  /** Total rendered width (fitted links + gap + ellipsis if present) — lets
   * DataRow reserve space for actions before laying out persistent fields. */
  usedWidth: number;
}

/**
 * Pure capacity math so a caller (e.g. DataRow) can learn the actions
 * segment's width before rendering it, to split row width between actions
 * and fields in one pass. `DataActions` calls this internally too, keeping
 * both in sync by construction.
 */
export function fitPrimaryActions<T>(
  actions: DataAction<T>[],
  maxWidth: number | undefined,
  data: T,
): FitActionsResult<T> {
  const visible = actions.filter((a) => !a.hidden);
  // A lone action renders as its icon (see DataActions) — one icon slot.
  if (visible.length === 1) {
    return { fitted: visible, overflow: [], usedWidth: ELLIPSIS_WIDTH };
  }
  const primary = visible
    .filter((a) => a.primary)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const secondary = visible.filter((a) => !a.primary);

  let used = 0;
  const fitted: DataAction<T>[] = [];
  const overflowPrimary: DataAction<T>[] = [];
  for (const a of primary) {
    const w = estimateActionWidth(resolveLabel(a, data));
    const next = used + (fitted.length > 0 ? ACTION_GAP : 0) + w;
    if (maxWidth == null || next <= maxWidth) {
      fitted.push(a);
      used = next;
    } else {
      overflowPrimary.push(a);
    }
  }

  const overflow = [...overflowPrimary, ...secondary].sort(
    (a, b) => (a.order ?? 999) - (b.order ?? 999),
  );
  const usedWidth =
    used +
    (overflow.length > 0
      ? (fitted.length > 0 ? ACTION_GAP : 0) + ELLIPSIS_WIDTH
      : 0);

  return { fitted, overflow, usedWidth };
}

export interface DataActionsProps<T> {
  actions: DataAction<T>[];
  data: T;
  md: boolean;
  /** Available width for the whole segment; `undefined` means unmeasured
   * yet, treated as unlimited for that first frame (same tradeoff as
   * screen-actions-row.tsx). */
  maxWidth?: number;
  className?: string;
}

/**
 * Row/card-level actions: `primary` actions greedy-fit into inline text
 * links by `order`; whatever doesn't fit, plus every non-primary action,
 * collapses into a trailing ellipsis. Below `md`, everything collapses
 * regardless of fit. A lone action is never a text link or a one-item
 * menu — it renders as its own icon (a pencil for Edit), at every width. Not reusing screen-actions-row.tsx's private
 * IconSlot/EllipsisButton — components/ui/ must not depend on
 * components/screens/.
 */
export function DataActions<T>({
  actions,
  data,
  md,
  maxWidth,
  className,
}: DataActionsProps<T>) {
  // One useThemeColor call per variant — hooks can't be called
  // conditionally/in a loop, so a new variant needs one more call here.
  const variantColor: Record<DataActionVariant, string> = {
    default: useThemeColor("foreground"),
    destructive: useThemeColor("destructive"),
  };
  const primaryColor = useThemeColor("primary");
  const visible = actions.filter((a) => !a.hidden);

  if (visible.length === 0) return null;

  if (visible.length === 1) {
    const a = visible[0];
    const variant = resolveVariant(a, data);
    return (
      <View className={className}>
        <HapticPressable
          onPress={a.disabled ? undefined : () => a.onPress(data)}
          disabled={a.disabled}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={resolveLabel(a, data)}
          className={cn(
            "h-9 w-9 items-center justify-center rounded-full active:opacity-60",
            a.disabled && "opacity-50",
          )}
        >
          <IconSymbol
            name={resolveIcon(a, data) as any}
            size={18}
            color={variant === "destructive" ? variantColor.destructive : primaryColor}
          />
        </HapticPressable>
      </View>
    );
  }

  if (!md) {
    return (
      <View className={className}>
        <EllipsisMenu
          actions={visible}
          data={data}
          variantColor={variantColor}
        />
      </View>
    );
  }

  const { fitted, overflow } = fitPrimaryActions(visible, maxWidth, data);
  if (fitted.length === 0 && overflow.length === 0) return null;

  return (
    <View
      className={cn("flex-row items-center", className)}
      style={{ gap: ACTION_GAP }}
    >
      {fitted.map((a, i) => (
        <Text
          key={i}
          onPress={a.disabled ? undefined : () => a.onPress(data)}
          accessibilityRole="button"
          accessibilityLabel={resolveLabel(a, data)}
          className={cn(
            "text-sm font-medium",
            ACTION_VARIANT_LINK_CLASS[resolveVariant(a, data)],
            a.disabled && "opacity-50",
          )}
        >
          {resolveLabel(a, data)}
        </Text>
      ))}
      {overflow.length > 0 ? (
        <EllipsisMenu
          actions={overflow}
          data={data}
          variantColor={variantColor}
        />
      ) : null}
    </View>
  );
}

function EllipsisMenu<T>({
  actions,
  data,
  variantColor,
}: {
  actions: DataAction<T>[];
  data: T;
  variantColor: Record<DataActionVariant, string>;
}) {
  return (
    <Menu native={Platform.OS === "ios"}>
      <Menu.Trigger>
        <HapticPressable
          className="h-9 w-9 items-center justify-center rounded-full"
          accessibilityLabel="More actions"
        >
          <IconSymbol
            name={"ellipsis" as any}
            size={18}
            color={variantColor.default}
          />
        </HapticPressable>
      </Menu.Trigger>
      <Menu.Content align="end" width={224}>
        {actions.map((a, i) => (
          <Menu.Item
            key={i}
            onSelect={() => a.onPress(data)}
            disabled={a.disabled}
            variant={resolveVariant(a, data)}
            label={resolveLabel(a, data)}
            systemImage={resolveIcon(a, data)}
            icon={
              <IconSymbol
                name={resolveIcon(a, data) as any}
                size={17}
                color={variantColor[resolveVariant(a, data)]}
              />
            }
            className="rounded-xl px-3 py-2.5"
          >
            <Text
              className={cn(
                "text-[15px]",
                ACTION_VARIANT_ROW_CLASS[resolveVariant(a, data)],
              )}
              numberOfLines={1}
            >
              {resolveLabel(a, data)}
            </Text>
          </Menu.Item>
        ))}
      </Menu.Content>
    </Menu>
  );
}
