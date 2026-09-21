import React, { useEffect } from "react";
import { View, Text } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { springs, duration, easing } from "@/components/ui/animate";
import { cn } from "@/lib/utils";

export interface StepProgressStep {
  id: string;
  label: string;
}

export interface StepProgressProps {
  className?: string;
  steps: StepProgressStep[];
  /** Index of the step currently shown. */
  current: number;
  /** Highest step index whose work has been saved, -1 = none. */
  completedUpTo: number;
}

/**
 * Compact horizontal stepper — a dot per step (number, or a checkmark once
 * saved) connected by animated fill lines, the current step highlighted.
 * Mirrors Apple's own multi-step setup flows (Health/Wallet) rather than a
 * flat unanimated progress bar.
 */
export function StepProgress({
  className,
  steps,
  current,
  completedUpTo,
}: StepProgressProps) {
  return (
    <View className={cn("flex-row items-center", className)}>
      {steps.map((step, i) => (
        <React.Fragment key={step.id}>
          <StepDot
            index={i}
            label={step.label}
            completed={i <= completedUpTo}
            current={i === current}
          />
          {i < steps.length - 1 ? (
            <StepConnector filled={i < completedUpTo} />
          ) : null}
        </React.Fragment>
      ))}
    </View>
  );
}

function StepDot({
  index,
  label,
  completed,
  current,
}: {
  index: number;
  label: string;
  completed: boolean;
  current: boolean;
}) {
  const scale = useSharedValue(1);
  useEffect(() => {
    scale.value = withSpring(1, springs.snappy);
    scale.value = withSpring(1.12, springs.snappy, () => {
      scale.value = withSpring(1, springs.snappy);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [completed, current]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const active = completed || current;

  return (
    <View className="items-center gap-1">
      {/* Ring shows "current", separate from the dot's completed/pending
       * fill. Border stays on unconditionally (only its color toggles) —
       * Android's border-radius clipping goes flaky when borderWidth itself
       * changes across renders. overflow:hidden is extra insurance. */}
      <View
        className={cn(
          "items-center justify-center rounded-full border-2 p-0.5",
          current ? "border-primary" : "border-transparent",
        )}
        style={{ borderRadius: 999, overflow: "hidden" }}
      >
        <Animated.View
          style={animatedStyle}
          className={cn(
            "h-7 w-7 items-center justify-center rounded-full border-2 border-continuous",
            active ? "border-primary bg-primary" : "border-border bg-card",
          )}
          accessibilityRole="text"
          accessibilityLabel={`${label}, ${completed ? "completed" : current ? "current step" : "not started"}`}
        >
          {completed ? (
            <IconSymbol name="checkmark" size={13} color="#ffffff" />
          ) : (
            <Text
              className={cn(
                "text-xs font-bold tabular-nums",
                current ? "text-primary-foreground" : "text-muted-foreground",
              )}
            >
              {index + 1}
            </Text>
          )}
        </Animated.View>
      </View>
    </View>
  );
}

function StepConnector({ filled }: { filled: boolean }) {
  const progress = useSharedValue(filled ? 1 : 0);
  useEffect(() => {
    progress.value = withTiming(filled ? 1 : 0, {
      duration: duration.normal,
      easing: easing.easeOut,
    });
  }, [filled, progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  return (
    <View className="mx-1 h-0.5 flex-1 overflow-hidden rounded-full bg-border">
      <Animated.View
        className="h-full rounded-full bg-primary"
        style={animatedStyle}
      />
    </View>
  );
}
