import React from "react";
import { View } from "react-native";
import * as ProgressPrimitive from "@rn-primitives/progress";
import Svg, { Circle } from "react-native-svg";
import Animated, {
  useAnimatedProps,
  withSpring,
} from "react-native-reanimated";
import { cn } from "@/lib/utils";
import { useThemeColor } from "@/hooks/use-theme-color";
import { springs } from "@/components/ui/animate";

export interface ProgressProps extends React.ComponentPropsWithoutRef<
  typeof View
> {
  className?: string;
  value?: number;
  indicatorClassName?: string;
  /** @default "linear" */
  shape?: "linear" | "circular";
  /** `shape="circular"` only. @default 60 */
  size?: number;
  /** `shape="circular"` only. @default 4 */
  strokeWidth?: number;
  /** `shape="circular"` only — centered content rendered over the ring
   * (e.g. a toast's pause/cancel buttons). */
  children?: React.ReactNode;
}

export function Progress({
  value = 0,
  className,
  indicatorClassName,
  shape = "linear",
  size = 60,
  strokeWidth = 4,
  children,
  ...props
}: ProgressProps) {
  const clampedValue = Math.min(100, Math.max(0, value));

  if (shape === "circular") {
    return (
      <CircularProgress
        value={clampedValue}
        size={size}
        strokeWidth={strokeWidth}
        className={className}
        {...props}
      >
        {children}
      </CircularProgress>
    );
  }

  return (
    <ProgressPrimitive.Root value={clampedValue} asChild>
      <View
        className={cn(
          "h-2 w-full overflow-hidden rounded-full bg-secondary",
          className,
        )}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: clampedValue }}
        {...props}
      >
        <ProgressPrimitive.Indicator asChild>
          <View
            className={cn("h-full rounded-full bg-primary", indicatorClassName)}
            style={{ width: `${clampedValue}%` }}
          />
        </ProgressPrimitive.Indicator>
      </View>
    </ProgressPrimitive.Root>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function CircularProgress({
  value,
  size,
  strokeWidth,
  className,
  children,
  ...props
}: {
  value: number;
  size: number;
  strokeWidth: number;
  className?: string;
  children?: React.ReactNode;
} & React.ComponentPropsWithoutRef<typeof View>) {
  // Stroke colors are resolved via useThemeColor, not className — SVG
  // doesn't take Tailwind classes the way a View does; this keeps the
  // ring theme-aware the same way every other themed SVG/icon in this
  // codebase resolves color (see alert.tsx, data/actions.tsx). `className`
  // itself still applies to the outer container View below.
  const trackColor = useThemeColor("secondary");
  const indicatorColor = useThemeColor("primary");

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: withSpring(
      circumference * (1 - value / 100),
      springs.gentle,
    ),
  }));

  return (
    <View
      className={className}
      style={{ width: size, height: size }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: value }}
      {...props}
    >
      <Svg
        width={size}
        height={size}
        // Rotate the whole ring (not the circle shape itself — `rotation`/
        // `originX`/`originY` on Circle are deprecated in react-native-svg
        // in favor of transform) so the indicator starts at 12 o'clock,
        // matching the iOS AirDrop reference.
        style={{ position: "absolute", transform: [{ rotate: "-90deg" }] }}
      >
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={indicatorColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          animatedProps={animatedProps}
          fill="none"
        />
      </Svg>
      {children ? (
        <View
          style={{ width: size, height: size }}
          className="items-center justify-center"
        >
          {children}
        </View>
      ) : null}
    </View>
  );
}
