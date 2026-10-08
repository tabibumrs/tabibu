import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Platform,
  type LayoutChangeEvent,
  useWindowDimensions,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  clamp,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { Fab, type FabProps } from "@/components/ui/fab";
import { springs } from "@/components/ui/animate";
import { useThemeColor } from "@/hooks/use-theme-color";

export interface ActionButtonItem {
  /** Android, web, and the `menu`/`dial` layout fallback. */
  icon: React.ReactNode;
  /** SF Symbol name for `Fab.Action` on iOS `layout="native"` — reuse the
   * same string already used for `icon`'s `IconSymbol name`. */
  systemImage?: string;
  label: string;
  onPress: () => void;
  variant?: "default" | "destructive";
}

/**
 * Float-mode drag boundaries. Min/max are callbacks (not numbers) because
 * the allowed range depends on the trigger's just-measured size.
 * `anchorRight`/`anchorBottom` mark the rest position (translate = 0); the
 * trigger always bounces back to the right edge on release — a left dock
 * was tried and dropped after dial-layout/positioning bugs.
 */
export interface ActionButtonFloatBounds {
  anchorRight: number;
  anchorBottom: number;
  minTranslateY: (size: { width: number; height: number }) => number;
  maxTranslateY: (size: { width: number; height: number }) => number;
  /** Bump whenever an input to the bound functions changes (screen height,
   * insets, ...) — the functions are new closures every render and can't be
   * diffed, so effects key off this instead to know when to re-clamp. */
  boundsKey?: string | number;
}

export interface ActionButtonProps {
  items: ActionButtonItem[];
  icon?: React.ReactNode;
  size?: FabProps["size"];
  className?: string;
  onLayout?: (e: LayoutChangeEvent) => void;
  /** Wraps the trigger in a draggable pill bound to the right edge.
   * @default false — non-floating call sites are unaffected. */
  float?: boolean;
  /** Float mode only — required when `float` is true. */
  floatBounds?: ActionButtonFloatBounds;
  /** Float mode only — initial `translateY` offset from rest (0 =
   * `anchorBottom`), same coordinate system as `floatBounds`. Read once on
   * mount and clamped; this component doesn't persist position itself. */
  initialPosition?: { offsetY: number };
  /** Float mode only — fires after a vertical drag settles or a resize
   * re-clamp; never for horizontal (always bounces back, never persisted).
   * Caller owns persistence, keeping this component state-agnostic. */
  onPositionChange?: (offsetY: number) => void;
}

/** Float-mode drag/clamp mechanics — a hook so the trigger markup below
 * stays identical regardless of `float`. Vertical position is draggable and
 * persisted; horizontal position is draggable for feel but always bounces
 * back to the right edge on release and is never persisted. */
function useFloatDrag(
  bounds: ActionButtonFloatBounds | undefined,
  initialPosition: { offsetY: number } | undefined,
  onPositionChange: ((offsetY: number) => void) | undefined,
) {
  const { width: windowW } = useWindowDimensions();
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const boxW = useSharedValue(0);
  const boxH = useSharedValue(0);
  const [measured, setMeasured] = useState(false);
  // Once dragged, `initialPosition` is stale — later bounds changes must
  // only re-clamp where the user left it, not restore the mount position.
  const hasDraggedRef = useRef(false);

  const persist = useCallback(
    (offsetY: number) => {
      hasDraggedRef.current = true;
      onPositionChange?.(offsetY);
    },
    [onPositionChange],
  );

  const onBoxLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      if (width <= 0 || height <= 0) return;
      boxW.value = width;
      boxH.value = height;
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
      const minTx = -(windowW - boxW.value - bounds.anchorRight);
      tx.value = clamp(startX.value + e.translationX, minTx, 0);
      ty.value = clamp(
        startY.value + e.translationY,
        bounds.minTranslateY(size),
        bounds.maxTranslateY(size),
      );
    })
    // eslint-disable-next-line react-hooks/refs
    .onEnd(() => {
      "worklet";
      if (!bounds) return;
      tx.value = withSpring(0, springs.bouncy);
      // The raw offset, exactly as `ty` already holds it — no formula to
      // invert on restore, just a clamp (see the effect below).
      scheduleOnRN(persist, ty.value);
    });

  useEffect(() => {
    if (!measured || !bounds || hasDraggedRef.current) return;
    const size = { width: boxW.value, height: boxH.value };
    const minTy = bounds.minTranslateY(size);
    const maxTy = bounds.maxTranslateY(size);
    // Guards against a value persisted under an older prop shape (e.g. the
    // `topFraction` this replaced) reading back as `undefined`: clamping
    // that produces NaN, which renders the trigger off-screen permanently.
    if (!initialPosition || !Number.isFinite(initialPosition.offsetY)) {
      ty.value = maxTy;
      return;
    }
    // Same coordinate system as `ty` — a clamp, not a reconstruction, so
    // this doesn't depend on window/size matching what they were when saved.
    ty.value = clamp(initialPosition.offsetY, minTy, maxTy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measured, bounds?.boundsKey]);

  // Keeps the trigger on-screen after rotation/resize — real inputs to the
  // bound functions are already folded into `boundsKey`, so that's enough
  // to re-run this.
  useEffect(() => {
    if (!measured || !bounds) return;
    const size = { width: boxW.value, height: boxH.value };
    const minTy = bounds.minTranslateY(size);
    const maxTy = bounds.maxTranslateY(size);
    ty.value = clamp(ty.value, minTy, maxTy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bounds?.boundsKey]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }],
  }));

  return { panGesture, onBoxLayout, style };
}

export function ActionButton({
  items,
  icon,
  size = "md",
  className,
  onLayout,
  float = false,
  floatBounds,
  initialPosition,
  onPositionChange,
}: ActionButtonProps) {
  const {
    panGesture,
    onBoxLayout,
    style: floatStyle,
  } = useFloatDrag(floatBounds, initialPosition, onPositionChange);

  const floatActive = float && !!floatBounds;
  const primaryColor = useThemeColor("primary");
  const destructiveColor = useThemeColor("destructive");

  const trigger = (
    <Fab.Group
      icon={icon}
      size={size}
      layout={Platform.OS === "ios" ? "native" : "dial"}
      accessibilityLabel="Open actions"
      className={className}
      anchored={!floatActive}
      tintColor={primaryColor}
      onLayout={(e: LayoutChangeEvent) => {
        onLayout?.(e);
        if (float) onBoxLayout(e);
      }}
    >
      {items.map((item, i) => (
        <Fab.Action
          key={i}
          icon={item.icon}
          systemImage={item.systemImage}
          label={item.label}
          destructive={item.variant === "destructive"}
          tintColor={
            item.variant === "destructive" ? destructiveColor : primaryColor
          }
          onPress={item.onPress}
        />
      ))}
    </Fab.Group>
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
          alignItems: "flex-start",
        },
        floatStyle,
      ]}
    >
      <GestureDetector gesture={panGesture}>{trigger}</GestureDetector>
    </Animated.View>
  );
}
