import React from "react";
import { View, Text, Platform } from "react-native";
import * as TooltipPrimitive from "@rn-primitives/tooltip";
import Animated from "react-native-reanimated";
import { entering, exiting } from "../animate";
import {
  HapticPressable,
  type PlatformPressableProps,
} from "../haptic-pressable";
import { cn } from "@/lib/utils";

export interface TooltipProps extends TooltipPrimitive.RootProps {
  children: React.ReactNode;
  onOpenChange?: (open: boolean) => void;
}

export function Tooltip({ children, onOpenChange }: TooltipProps) {
  return (
    <TooltipPrimitive.Root onOpenChange={onOpenChange}>
      {children}
    </TooltipPrimitive.Root>
  );
}

export interface TooltipTriggerProps extends Omit<
  PlatformPressableProps,
  "children"
> {
  className?: string;
  children?: React.ReactNode;
}

export function TooltipTrigger({
  className,
  children,
  ...props
}: TooltipTriggerProps) {
  return (
    <TooltipPrimitive.Trigger asChild>
      <HapticPressable
        className={cn("min-h-12 min-w-12", className)}
        accessible={true}
        accessibilityRole="button"
        {...props}
      >
        {children}
      </HapticPressable>
    </TooltipPrimitive.Trigger>
  );
}

export interface TooltipContentProps extends React.ComponentPropsWithoutRef<
  typeof View
> {
  className?: string;
  children?: React.ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  sideOffset?: number;
}

export function TooltipContent({
  className,
  children,
  side = "top",
  sideOffset = 8,
  ...props
}: TooltipContentProps) {
  // Native tap-to-open doubles as the trigger's own onPress, so the callout
  // and the action fire in the same gesture — finicky rather than helpful.
  // Web gets real hover-driven reveal (see tooltip.web's Radix Trigger), so
  // only render there.
  if (Platform.OS !== "web") return null;
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        side={side}
        sideOffset={sideOffset}
        avoidCollisions
      >
        <Animated.View entering={entering.fadeIn} exiting={exiting.fadeOut}>
          <View
            className={cn(
              "rounded-md bg-primary px-3 py-1.5 border-continuous",
              className,
            )}
            {...props}
          >
            {typeof children === "string" ? (
              <Text className="text-xs text-primary-foreground text-center">
                {children}
              </Text>
            ) : (
              children
            )}
          </View>
        </Animated.View>
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  );
}
