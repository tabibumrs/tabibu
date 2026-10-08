import { useContext } from "react";
import { useWindowDimensions } from "react-native";
import { ContainerWidthContext } from "./container-width-context";

// Matches Tailwind v4 / Uniwind default breakpoints.
export const BREAKPOINTS = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  "2xl": 1536,
} as const;

export type Breakpoint = keyof typeof BREAKPOINTS;
export type BreakpointOrBase = "xs" | Breakpoint;

/**
 * Current active breakpoint and helpers for responsive logic in
 * StyleSheet-based components. For className-based components, use Uniwind's
 * responsive prefixes (sm:, md:, lg:...) instead.
 *
 * @example const columns = select({ xs: 1, md: 2, lg: 3 });
 */
export function useBreakpoint() {
  const containerWidth = useContext(ContainerWidthContext);
  const { width: windowWidth } = useWindowDimensions();
  // A ScreenLayoutSplitView pane's measured width wins when present —
  // see container-width-context.ts's own doc comment.
  const width = containerWidth ?? windowWidth;

  const current: BreakpointOrBase =
    width >= BREAKPOINTS["2xl"]
      ? "2xl"
      : width >= BREAKPOINTS.xl
        ? "xl"
        : width >= BREAKPOINTS.lg
          ? "lg"
          : width >= BREAKPOINTS.md
            ? "md"
            : width >= BREAKPOINTS.sm
              ? "sm"
              : "xs";

  const is = (bp: Breakpoint) => width >= BREAKPOINTS[bp];

  /**
   * Value for the largest matching breakpoint, falling back to smaller ones —
   * mirrors how Tailwind cascades responsive classes.
   */
  function select<T>(
    values: Partial<Record<BreakpointOrBase, T>>,
  ): T | undefined {
    const order: BreakpointOrBase[] = ["2xl", "xl", "lg", "md", "sm", "xs"];
    for (const bp of order) {
      if (bp === "xs" || width >= BREAKPOINTS[bp]) {
        if (values[bp] !== undefined) return values[bp];
      }
    }
    return undefined;
  }

  return {
    width,
    current,
    is,
    select,
    sm: width >= BREAKPOINTS.sm,
    md: width >= BREAKPOINTS.md,
    lg: width >= BREAKPOINTS.lg,
    xl: width >= BREAKPOINTS.xl,
    "2xl": width >= BREAKPOINTS["2xl"],
  };
}
