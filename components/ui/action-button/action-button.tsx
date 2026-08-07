import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  type LayoutChangeEvent,
  type ViewStyle,
  Platform,
  useWindowDimensions,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  clamp,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { FAB } from "@/components/ui/fab";
import type { FABProps } from "@/components/ui/fab";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { springs } from "@/components/ui/animate";
import { cn } from "@/lib/utils";

const STAGGER_MS = 60;
const FADE_MS = 150;
const GAP = 10; // matches gap-2.5
const IsWeb = Platform.OS === "web";

export type ActionSide = "up" | "down" | "left" | "right";

export interface ActionButtonItem {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  variant?: FABProps["variant"];
}

export type ActionLabelPosition = "left" | "right";

/**
 * Float-mode drag boundaries — a callback shape (not plain numbers) because
 * the allowed range depends on the trigger's own just-measured size, the
 * same way the original hand-rolled version in patient-workspace.tsx
 * derived `minTx`/`minTy`/`maxTy` from `railW.value`/`railH.value`.
 * `anchorRight`/`anchorBottom` are the CSS anchor for the rest position
 * (translateX/Y = 0) — the app-shell-specific numbers (sidebar width,
 * tab-bar height, safe-area insets) all live in the caller's own bound
 * functions, not in this generic primitive. Rightmost translateX is always
 * 0 (can't drag past the rest position) — only the leftmost bound is
 * caller-supplied.
 */
export interface ActionButtonFloatBounds {
  anchorRight: number;
  anchorBottom: number;
  minTranslateX: (size: { width: number; height: number }) => number;
  minTranslateY: (size: { width: number; height: number }) => number;
  maxTranslateY: (size: { width: number; height: number }) => number;
}

export interface ActionButtonProps {
  items: ActionButtonItem[];
  icon?: React.ReactNode;
  size?: NonNullable<FABProps["size"]>;
  side?: ActionSide;
  labelPosition?: ActionLabelPosition;
  className?: string;
  onLayout?: (e: LayoutChangeEvent) => void;
  /** Wraps the trigger in a draggable, edge-snapping floating pill — the
   * generic mechanics `patient-workspace.tsx`'s rail used to hand-roll with
   * its own `Gesture.Pan()`. @default false — every existing (non-floating)
   * call site is unaffected. */
  float?: boolean;
  /** Float mode only — required when `float` is true. */
  floatBounds?: ActionButtonFloatBounds;
  /** Float mode only — initial dock side + vertical position (0-1 fraction
   * of window height). Read once on mount/first measure — this component
   * doesn't persist position itself, see `onPositionChange`. */
  initialPosition?: { side: "left" | "right"; topFraction: number };
  /** Float mode only — fires after a drag settles (on release, and after a
   * window-resize re-clamp). Caller owns persistence (e.g. a Zustand
   * store), keeping this a portable components/ui/ primitive with no
   * app-state coupling. */
  onPositionChange?: (side: "left" | "right", topFraction: number) => void;
}

// Pixel height/width of each FAB size variant.
const FAB_SIZE_PX: Record<NonNullable<FABProps["size"]>, number> = {
  sm: 48,
  md: 56,
  lg: 64,
  extended: 56,
};

// Items are absolutely positioned so they float outside the root View's
// layout bounds. This keeps the root View trigger-sized, which prevents the
// GestureDetector hit area from covering the invisible items space.
function itemsContainerStyle(
  side: ActionSide,
  triggerPx: number,
  labelPosition: ActionLabelPosition,
): ViewStyle {
  const shared = { position: "absolute" as const, gap: GAP };
  switch (side) {
    case "up":
      return {
        ...shared,
        bottom: triggerPx + GAP,
        ...(labelPosition === "left"
          ? { right: 0, alignItems: "flex-end" as const }
          : { left: 0, alignItems: "flex-start" as const }),
        flexDirection: "column-reverse",
      };
    case "down":
      return {
        ...shared,
        top: triggerPx + GAP,
        ...(labelPosition === "left"
          ? { right: 0, alignItems: "flex-end" as const }
          : { left: 0, alignItems: "flex-start" as const }),
        flexDirection: "column",
      };
    case "left":
      return {
        ...shared,
        right: triggerPx + GAP,
        top: 0,
        flexDirection: "row-reverse",
        alignItems: "center",
      };
    case "right":
      return {
        ...shared,
        left: triggerPx + GAP,
        top: 0,
        flexDirection: "row",
        alignItems: "center",
      };
  }
}

// How far each item is nudged toward the trigger when closed.
const CLOSED_OFFSET: Record<ActionSide, number> = {
  up: 12,
  down: -12,
  left: 12,
  right: -12,
};

const ITEM_CLASS: Record<ActionSide, string> = {
  up: "flex-row items-center gap-3",
  down: "flex-row items-center gap-3",
  left: "flex-col items-center gap-1",
  right: "flex-col items-center gap-1",
};

interface ActionItemProps {
  item: ActionButtonItem;
  index: number;
  totalItems: number;
  side: ActionSide;
  labelPosition: ActionLabelPosition;
  progress: SharedValue<number>;
  onPress: () => void;
}

function ActionItemLabel({
  label,
  compact,
}: {
  label: string;
  compact?: boolean;
}) {
  return (
    <View
      className={cn(
        "flex rounded-xl border border-border bg-card px-3 py-1.5 shadow-sm border-continuous",
        IsWeb && "flex flex-1 w-max",
      )}
      style={{ maxHeight: 32 }}
    >
      <Text
        className={cn(
          "font-medium text-foreground",
          compact ? "text-xs text-center" : "text-sm",
        )}
      >
        {label}
      </Text>
    </View>
  );
}

function ActionItem({
  item,
  index,
  totalItems,
  side,
  labelPosition,
  progress,
  onPress,
}: ActionItemProps) {
  const totalMs = (totalItems - 1) * STAGGER_MS + FADE_MS;
  const s = (index * STAGGER_MS) / totalMs;
  const e = Math.min((index * STAGGER_MS + FADE_MS) / totalMs, 1);
  const offset = CLOSED_OFFSET[side];
  const isVertical = side === "up" || side === "down";

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [s, e], [0, 1], "clamp"),
    transform: isVertical
      ? [
          {
            translateY: interpolate(
              progress.value,
              [0, 1],
              [offset, 0],
              "clamp",
            ),
          },
        ]
      : [
          {
            translateX: interpolate(
              progress.value,
              [0, 1],
              [offset, 0],
              "clamp",
            ),
          },
        ],
  }));

  const labelBeforeIcon = isVertical && labelPosition === "left";

  return (
    <Animated.View style={style} className={ITEM_CLASS[side]}>
      {labelBeforeIcon ? (
        <ActionItemLabel label={item.label} compact={!isVertical} />
      ) : null}
      <FAB
        size="sm"
        position="none"
        variant={item.variant ?? "default"}
        icon={item.icon}
        onPress={onPress}
      />
      {!labelBeforeIcon ? (
        <ActionItemLabel label={item.label} compact={!isVertical} />
      ) : null}
    </Animated.View>
  );
}

/** Float-mode drag/clamp/snap-to-edge mechanics — a hook so the trigger
 * markup below stays identical regardless of `float`. */
function useFloatDrag(
  bounds: ActionButtonFloatBounds | undefined,
  initialPosition: { side: "left" | "right"; topFraction: number } | undefined,
  onPositionChange:
    | ((side: "left" | "right", topFraction: number) => void)
    | undefined,
) {
  const { height: windowH } = useWindowDimensions();
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const boxW = useSharedValue(0);
  const boxH = useSharedValue(0);
  const [measured, setMeasured] = useState(false);
  const [side, setSide] = useState<"left" | "right">(
    initialPosition?.side ?? "right",
  );

  const persist = useCallback(
    (nextSide: "left" | "right", topFraction: number) => {
      setSide(nextSide);
      onPositionChange?.(nextSide, topFraction);
    },
    [onPositionChange],
  );

  const onBoxLayout = useCallback(
    (e: LayoutChangeEvent) => {
      boxW.value = e.nativeEvent.layout.width;
      boxH.value = e.nativeEvent.layout.height;
      if (!measured) setMeasured(true);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [measured],
  );

  const panGesture = Gesture.Pan()
    .onStart(() => {
      startX.value = tx.value;
      startY.value = ty.value;
    })
    .onUpdate((e) => {
      "worklet";
      if (!bounds) return;
      const size = { width: boxW.value, height: boxH.value };
      tx.value = clamp(
        startX.value + e.translationX,
        bounds.minTranslateX(size),
        0,
      );
      ty.value = clamp(
        startY.value + e.translationY,
        bounds.minTranslateY(size),
        bounds.maxTranslateY(size),
      );
    })
    .onEnd(() => {
      "worklet";
      if (!bounds) return;
      const size = { width: boxW.value, height: boxH.value };
      const minTx = bounds.minTranslateX(size);
      // Dock to whichever horizontal edge the pill's center is closest to.
      const centerFromRight = bounds.anchorRight + boxW.value / 2 - tx.value;
      const snapLeft = centerFromRight > bounds.anchorRight + boxW.value;
      tx.value = withSpring(snapLeft ? minTx : 0, springs.snappy);

      const topFraction =
        (windowH - bounds.anchorBottom - boxH.value + ty.value) / windowH;
      scheduleOnRN(persist, snapLeft ? "left" : "right", topFraction);
    });

  // Restore the persisted position once the trigger has been measured.
  useEffect(() => {
    if (!measured || !bounds) return;
    const size = { width: boxW.value, height: boxH.value };
    const minTx = bounds.minTranslateX(size);
    const minTy = bounds.minTranslateY(size);
    const maxTy = bounds.maxTranslateY(size);
    if (!initialPosition) {
      ty.value = maxTy;
      setSide("right");
      return;
    }
    tx.value = initialPosition.side === "left" ? minTx : 0;
    setSide(initialPosition.side);
    const targetY =
      initialPosition.topFraction * windowH -
      (windowH - bounds.anchorBottom - boxH.value);
    ty.value = clamp(targetY, minTy, maxTy);
    // Run only once the size is known; later resizes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measured]);

  // Keep the trigger on-screen and edge-docked after rotation/resize.
  useEffect(() => {
    if (!measured || !bounds) return;
    const size = { width: boxW.value, height: boxH.value };
    const minTx = bounds.minTranslateX(size);
    const minTy = bounds.minTranslateY(size);
    const maxTy = bounds.maxTranslateY(size);
    const snapLeft = side === "left";
    tx.value = withSpring(snapLeft ? minTx : 0, springs.snappy);
    ty.value = clamp(ty.value, minTy, maxTy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [windowH, bounds?.anchorBottom, bounds?.anchorRight]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }],
  }));

  return { panGesture, onBoxLayout, style, side };
}

export function ActionButton({
  items,
  icon,
  size = "md",
  side = "down",
  labelPosition = "left",
  className,
  onLayout,
  float = false,
  floatBounds,
  initialPosition,
  onPositionChange,
}: ActionButtonProps) {
  const [open, setOpen] = useState(false);
  const progress = useSharedValue(0);
  const totalMs = (items.length - 1) * STAGGER_MS + FADE_MS;

  const {
    panGesture,
    onBoxLayout,
    style: floatStyle,
    side: floatSide,
  } = useFloatDrag(floatBounds, initialPosition, onPositionChange);

  function toggle() {
    const next = !open;
    setOpen(next);
    // Bespoke duration (not an animate.tsx preset) is intentional here —
    // ActionItem's own stagger math below interpolates against this same
    // totalMs, which scales with item count, so a fixed preset duration
    // would desync the stagger from how long the toggle itself takes.
    progress.value = withTiming(next ? 1 : 0, { duration: totalMs });
  }

  const trigger = (
    // overflow:visible lets absolutely-positioned items render outside this
    // view's bounds. collapsable:false keeps the native view alive for RNGH.
    // The root stays trigger-sized, so GestureDetector's hit area never
    // covers the invisible items space.
    <View
      onLayout={(e) => {
        onLayout?.(e);
        if (float) onBoxLayout(e);
      }}
      collapsable={false}
      style={{ overflow: "visible" }}
      className={className}
    >
      <FAB
        size={size}
        position="none"
        variant={open ? "destructive" : "default"}
        icon={
          open ? (
            <IconSymbol name="xmark" size={20} color="#ffffff" />
          ) : (
            (icon ?? (
              <IconSymbol name="line.3.horizontal" size={20} color="#ffffff" />
            ))
          )
        }
        onPress={toggle}
        accessibilityLabel={open ? "Close actions" : "Open actions"}
      />

      <View
        style={itemsContainerStyle(
          side,
          FAB_SIZE_PX[size],
          float ? (floatSide === "left" ? "right" : "left") : labelPosition,
        )}
        pointerEvents={open ? "box-none" : "none"}
      >
        {items.map((item, i) => (
          <ActionItem
            key={i}
            item={item}
            index={i}
            totalItems={items.length}
            side={side}
            labelPosition={
              float ? (floatSide === "left" ? "right" : "left") : labelPosition
            }
            progress={progress}
            onPress={() => {
              toggle();
              item.onPress();
            }}
          />
        ))}
      </View>
    </View>
  );

  if (!float || !floatBounds) return trigger;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        {
          position: "absolute",
          right: floatBounds.anchorRight,
          bottom: floatBounds.anchorBottom,
        },
        floatStyle,
      ]}
    >
      <GestureDetector gesture={panGesture}>{trigger}</GestureDetector>
    </Animated.View>
  );
}
