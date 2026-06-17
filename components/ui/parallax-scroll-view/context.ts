import { createContext, useContext } from "react";
import type { SharedValue } from "react-native-reanimated";

export interface ParallaxScrollViewContextValue {
  /** Raw scroll offset in pixels. Use inside useAnimatedStyle for UI-thread animations. */
  scrollY: SharedValue<number>;
  /**
   * Collapse progress: 0 = fully expanded, 1 = fully collapsed.
   * Interpolate any value against this to drive header child animations.
   * Use inside useAnimatedStyle for UI-thread animations.
   */
  progress: SharedValue<number>;
  /** Full (expanded) header height in pixels. */
  expandedHeight: number;
  /** Collapsed header height in pixels (only meaningful when sticky=true). */
  collapsedHeight: number;
  /** Whether the header is in sticky mode. */
  isSticky: boolean;
}

export const ParallaxScrollViewContext =
  createContext<ParallaxScrollViewContextValue | null>(null);

/**
 * Access header scroll measurements from any child of ParallaxScrollView.
 *
 * @example — fade out hero image as header collapses
 * const { progress } = useParallaxScrollView();
 * const style = useAnimatedStyle(() => ({
 *   opacity: interpolate(progress.value, [0, 0.6, 1], [1, 0.5, 0]),
 * }));
 *
 * @example — conditionally show a compact title
 * const { progress } = useParallaxScrollView();
 * const collapsed = useDerivedValue(() => progress.value > 0.8);
 * // Then drive Reanimated visibility or use animatedProps
 */
export function useParallaxScrollView(): ParallaxScrollViewContextValue {
  const ctx = useContext(ParallaxScrollViewContext);
  if (!ctx) {
    throw new Error(
      "useParallaxScrollView must be used inside <ParallaxScrollView>",
    );
  }
  return ctx;
}
