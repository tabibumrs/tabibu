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
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withDelay,
  withRepeat,
  type WithSpringConfig,
} from "react-native-reanimated";

export const springs: Record<string, WithSpringConfig> = {
  bouncy: { damping: 12, stiffness: 150, mass: 0.5 },
  snappy: { damping: 18, stiffness: 250, mass: 0.8 },
  gentle: { damping: 20, stiffness: 120, mass: 1 },
  stiff: { damping: 26, stiffness: 350, mass: 1 },
  default: { damping: 15, stiffness: 180, mass: 0.8 },
};

// Reanimated web does not support .easing() or .springify() on layout animations.
// Duration-only variants are used here; native gets cubic easing via animate.tsx.
export const entering = {
  fadeIn: FadeIn.duration(200),
  fadeInUp: FadeInUp.duration(220),
  fadeInDown: FadeInDown.duration(220),
  slideInUp: SlideInUp.duration(300),
  slideInDown: SlideInDown.duration(300),
  slideInLeft: SlideInLeft.duration(300),
  slideInRight: SlideInRight.duration(300),
  zoomIn: ZoomIn.duration(200),
  bounceIn: BounceIn.duration(400),
  flipInX: FlipInXUp.duration(400),
  popIn: ZoomIn.duration(100),
};

export const exiting = {
  fadeOut: FadeOut.duration(150),
  fadeOutUp: FadeOutUp.duration(200),
  fadeOutDown: FadeOutDown.duration(200),
  slideOutUp: SlideOutUp.duration(200),
  slideOutDown: SlideOutDown.duration(200),
  slideOutLeft: SlideOutLeft.duration(200),
  slideOutRight: SlideOutRight.duration(200),
  zoomOut: ZoomOut.duration(200),
  popOut: ZoomOut.duration(100),
};

// ── Layout Transition Presets ─────────────────────────────────
// Web: no springify() on layout animations — duration-only.
export const layout = {
  snappy: LinearTransition.duration(250),
};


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

export const easing = {
  easeOut: Easing.out(Easing.cubic),
  easeIn: Easing.in(Easing.cubic),
  easeInOut: Easing.inOut(Easing.cubic),
  spring: Easing.bezier(0.175, 0.885, 0.32, 1.275),
  bounce: Easing.bounce,
};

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

export function stagger(index: number, interval = 50) {
  return withDelay(
    index * interval,
    withTiming(1, { duration: duration.normal }),
  );
}

// ── Continuous Loop Presets ────────────────────────────────────
/** One full rotation's duration for `useSpinAnimation`. */
export const SPIN_DURATION_MS = 800;

/**
 * Continuous 360° rotation loop — e.g. IconSymbol's "spin.<name>" verb
 * convention, driven by a caller-owned `spinning` boolean (flips true right
 * before a promise-based action starts, false once it settles). Stops at
 * the next completed full rotation instead of snapping back to 0 mid-spin,
 * so the stop never reads as a jarring reset. Unlike the layout-animation
 * presets above, `.easing()`/`.springify()` aren't in play here at all —
 * withRepeat/withTiming on a plain shared value works the same on web as
 * native, so this is otherwise identical to animate.tsx's own version.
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
