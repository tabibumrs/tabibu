import React from "react";
import { Text, View } from "react-native";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverClose,
} from "@/components/ui/popover";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/utils";

/**
 * Color intent for a DataAction — same idea as Button's own `variant` prop,
 * but scoped to color only: an action never gets a background fill (it's
 * always a plain text link or a popover row, never a solid button), so a
 * variant only ever shifts the label/icon color, never adds a `bg-*` class.
 * A closed union (not a raw boolean) so more intents (e.g. a "warning" tone)
 * can be added later without another one-off boolean flag next to this one.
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
 * A row/card-level action — generic, not DataRow-specific, since DataGrid
 * and non-data-row UIs (e.g. an extensions list with an "Install" action)
 * reuse DataActions below too.
 */
export interface DataAction<T> {
  /** Static, or a function of the row's own data (e.g. "Start visit" vs
   * "End active visit" depending on that row's current state) — resolved
   * per-row at render time via resolveLabel below. */
  label: string | ((data: T) => string);
  /** SF Symbol name — only rendered inside the ellipsis menu; a primary
   * action rendered inline is text-only (see DataActions' own doc comment).
   * Same static-or-per-row-function shape as `label`. */
  icon: string | ((data: T) => string);
  onPress: (data: T) => void;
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
  /** Static, or a function of the row's own data (e.g. a "delete" action
   * turning destructive only for a locked record) — same
   * static-or-per-row-function shape as `label`/`icon`. @default "default" */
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
  /** Total rendered width of the actions segment (fitted links + gap +
   * ellipsis, when present) — lets a caller like DataRow reserve the right
   * amount of space for actions before handing the remainder to its own
   * persistent fields. */
  usedWidth: number;
}

/**
 * Pure capacity math, extracted so DataRow (or any other caller) can learn
 * how much width the actions segment will actually consume *before*
 * rendering it — needed to split available row width between actions and
 * persistent fields in one pass. `DataActions` below calls this internally
 * too, so both stay in sync by construction.
 */
export function fitPrimaryActions<T>(
  actions: DataAction<T>[],
  maxWidth: number | undefined,
  data: T,
): FitActionsResult<T> {
  const visible = actions.filter((a) => !a.hidden);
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
  /**
   * Available width for the whole actions segment. `undefined` means "not
   * measured yet" — treated as unlimited (every primary action renders
   * unclipped for that first frame), the same tradeoff
   * screen-actions-row.tsx's own `maxWidth == null` case accepts.
   */
  maxWidth?: number;
  className?: string;
}

/**
 * Row/card-level actions: any number of `primary` actions compete for
 * inline visible rendering as text links, width-permitting (greedy fit by
 * `order`); everything that doesn't fit — plus every non-primary action —
 * collapses into a trailing ellipsis Popover. Below `md`, nothing renders
 * inline at all, primary or not; everything lives in one ellipsis (mirrors
 * screen-actions-row.tsx's own `!md` rule that 2+ actions never partially
 * fit, they fully collapse). Deliberately not imported from
 * screen-actions-row.tsx — that file's IconSlot/EllipsisButton are private
 * and coupled to ScreenModule/resolveIcon; components/ui/ must not depend
 * on components/screens/.
 */
export function DataActions<T>({
  actions,
  data,
  md,
  maxWidth,
  className,
}: DataActionsProps<T>) {
  // One useThemeColor call per known variant — adding a new
  // DataActionVariant later means adding one more call + map entry here,
  // not a dynamic per-variant hook loop (hooks can't be called
  // conditionally/in a loop).
  const variantColor: Record<DataActionVariant, string> = {
    default: useThemeColor("foreground"),
    destructive: useThemeColor("destructive"),
  };
  const visible = actions.filter((a) => !a.hidden);

  if (visible.length === 0) return null;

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
    <Popover>
      <PopoverTrigger
        className="h-9 w-9 items-center justify-center rounded-full"
        accessibilityLabel="More actions"
      >
        <IconSymbol
          name={"ellipsis" as any}
          size={18}
          color={variantColor.default}
        />
      </PopoverTrigger>
      <PopoverContent align="end" side="bottom" className="w-56 p-1.5">
        {actions.map((a, i) => (
          <PopoverClose
            key={i}
            onPress={() => a.onPress(data)}
            disabled={a.disabled}
            className={cn(
              "flex-row items-center gap-3 rounded-xl px-3 py-2.5 active:bg-accent/50",
              a.disabled && "opacity-50",
            )}
          >
            <IconSymbol
              name={resolveIcon(a, data) as any}
              size={17}
              color={variantColor[resolveVariant(a, data)]}
            />
            <Text
              className={cn(
                "flex-1 text-[15px]",
                ACTION_VARIANT_ROW_CLASS[resolveVariant(a, data)],
              )}
              numberOfLines={1}
            >
              {resolveLabel(a, data)}
            </Text>
          </PopoverClose>
        ))}
      </PopoverContent>
    </Popover>
  );
}
