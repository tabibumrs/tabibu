import { useWindowDimensions } from "react-native";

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
 * Returns the current active breakpoint and helpers for responsive logic
 * in StyleSheet-based components. For className-based components, use
 * Uniwind responsive prefixes (sm:, md:, lg:, xl:, 2xl:) instead.
 *
 * @example
 * const { isMd, select } = useBreakpoint();
 * const columns = select({ xs: 1, md: 2, lg: 3 });
 * const layout = isMd ? 'row' : 'column';
 */
export function useBreakpoint() {
  const { width } = useWindowDimensions();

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
   * Returns the value for the largest matching breakpoint, falling back to
   * smaller ones — mirrors how Tailwind cascades responsive classes.
   *
   * @example
   * select({ xs: 'none', md: 'flex', lg: 'grid' }) // returns 'grid' on lg+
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
