import { useCallback, useEffect } from "react";
import {
  Easing,
  FadeIn,
  LinearTransition,
  FadeOut,
  FadeInUp,
  FadeInDown,
  FadeOutUp,
  FadeOutDown,
  SlideInUp,
  SlideInDown,
  SlideInLeft,
  SlideInRight,
  SlideOutUp,
  SlideOutDown,
  SlideOutLeft,
  SlideOutRight,
  ZoomIn,
  ZoomOut,
  BounceIn,
  FlipInXUp,
  ReduceMotion,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withDelay,
  withRepeat,
  type WithSpringConfig,
} from "react-native-reanimated";

// ── Spring Presets (iOS-quality physics) ──────────────────────
export const springs: Record<string, WithSpringConfig> = {
  bouncy: { damping: 12, stiffness: 150, mass: 0.5 },
  snappy: { damping: 18, stiffness: 250, mass: 0.8 },
  gentle: { damping: 20, stiffness: 120, mass: 1 },
  stiff: { damping: 26, stiffness: 350, mass: 1 },
  default: { damping: 15, stiffness: 180, mass: 0.8 },
};

// ── Layout Animation Presets (entering) ───────────────────────
// springify() overshoots — use only for transient toast/banner surfaces, not
// dialogs or expand-in-place content.
// reduceMotion(Never): Reanimated disables entering animations under OS
// reduce-motion by default, which can strand a view at opacity 0/offscreen —
// forced on so content always reaches its final visible state.
export const entering = {
  fadeIn: FadeIn.duration(200).reduceMotion(ReduceMotion.Never),
  fadeInUp: FadeInUp.duration(220)
    .easing(Easing.out(Easing.cubic))
    .reduceMotion(ReduceMotion.Never),
  fadeInDown: FadeInDown.duration(220)
    .easing(Easing.out(Easing.cubic))
    .reduceMotion(ReduceMotion.Never),
  slideInUp: SlideInUp.duration(300)
    .springify()
    .reduceMotion(ReduceMotion.Never),
  slideInDown: SlideInDown.duration(300)
    .springify()
    .reduceMotion(ReduceMotion.Never),
  slideInLeft: SlideInLeft.duration(300)
    .springify()
    .reduceMotion(ReduceMotion.Never),
  slideInRight: SlideInRight.duration(300)
    .springify()
    .reduceMotion(ReduceMotion.Never),
  zoomIn: ZoomIn.duration(200)
    .easing(Easing.out(Easing.cubic))
    .reduceMotion(ReduceMotion.Never),
  bounceIn: BounceIn.duration(400).reduceMotion(ReduceMotion.Never),
  flipInX: FlipInXUp.duration(400).reduceMotion(ReduceMotion.Never),
  /** Native context-menu/popover pop-in — slight overshoot scale, not a flat zoom. */
  popIn: ZoomIn.duration(100)
    .easing(Easing.out(Easing.back(1.15)))
    .withInitialValues({ transform: [{ scale: 0.92 }] })
    .reduceMotion(ReduceMotion.Never),
};

// ── Layout Animation Presets (exiting) ────────────────────────
export const exiting = {
  fadeOut: FadeOut.duration(150).reduceMotion(ReduceMotion.Never),
  fadeOutUp: FadeOutUp.duration(200).reduceMotion(ReduceMotion.Never),
  fadeOutDown: FadeOutDown.duration(200).reduceMotion(ReduceMotion.Never),
  slideOutUp: SlideOutUp.duration(200).reduceMotion(ReduceMotion.Never),
  slideOutDown: SlideOutDown.duration(200).reduceMotion(ReduceMotion.Never),
  slideOutLeft: SlideOutLeft.duration(200).reduceMotion(ReduceMotion.Never),
  slideOutRight: SlideOutRight.duration(200).reduceMotion(ReduceMotion.Never),
  zoomOut: ZoomOut.duration(200).reduceMotion(ReduceMotion.Never),
  popOut: ZoomOut.duration(100)
    .easing(Easing.in(Easing.cubic))
    .reduceMotion(ReduceMotion.Never),
};

// ── Layout Transition Presets ─────────────────────────────────
/** Size/position changes between renders (a view growing, siblings
 * reflowing around it) — `springs.snappy`'s physics. */
export const layout = {
  snappy: LinearTransition.springify()
    .damping(18)
    .stiffness(250)
    .mass(0.8)
    .reduceMotion(ReduceMotion.Never),
};

// ── Duration Presets (ms) ─────────────────────────────────────
export const duration = {
  /** Near-instant: a control toggled constantly (DataRow's expand), where
   * any longer gets felt on every tap. */
  instant: 50,
  fast: 150,
  /** Shell transitions: sidebar width, content padding shift. */
  ui: 180,
  normal: 250,
  slow: 400,
  slower: 600,
};

// ── Easing Presets ────────────────────────────────────────────
export const easing = {
  easeOut: Easing.out(Easing.cubic),
  easeIn: Easing.in(Easing.cubic),
  easeInOut: Easing.inOut(Easing.cubic),
  spring: Easing.bezier(0.175, 0.885, 0.32, 1.275),
  bounce: Easing.bounce,
};

// ── Hooks ─────────────────────────────────────────────────────

/** Spring-based scale for press feedback. Attach onPressIn/onPressOut to Pressable. */
export function usePressAnimation(scale = 0.96) {
  const pressed = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressed.value }],
  }));
  const onPressIn = useCallback(() => {
    pressed.value = withSpring(scale, springs.snappy);
  }, [scale, pressed]);
  const onPressOut = useCallback(() => {
    pressed.value = withSpring(1, springs.snappy);
  }, [pressed]);
  return { animatedStyle, onPressIn, onPressOut };
}

/** Staggered delay for child entrance animations. Returns delay(ms) for index. */
export function stagger(index: number, interval = 50) {
  return withDelay(
    index * interval,
    withTiming(1, { duration: duration.normal }),
  );
}

// ── Continuous Loop Presets ────────────────────────────────────
// Separate from the one-shot `duration` presets above, which describe how
// long a transition takes to *settle*, not how fast a continuous loop cycles.
/** One full rotation's duration for `useSpinAnimation`. */
export const SPIN_DURATION_MS = 800;

/**
 * Continuous 360° rotation loop, driven by a caller-owned `spinning`
 * boolean. Stops at the next completed full rotation rather than snapping
 * back to 0 mid-spin, so the stop never reads as a jarring reset.
 */
export function useSpinAnimation(spinning: boolean) {
  const rotation = useSharedValue(0);
  useEffect(() => {
    if (spinning) {
      rotation.value = withRepeat(
        withTiming(rotation.value + 360, {
          duration: SPIN_DURATION_MS,
          easing: Easing.linear,
        }),
        -1,
      );
    } else {
      rotation.value = withTiming(Math.ceil(rotation.value / 360) * 360, {
        duration: SPIN_DURATION_MS / 2,
        easing: Easing.linear,
      });
    }
  }, [spinning, rotation]);
  return useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));
}
