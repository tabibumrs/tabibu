import React from "react";
import { View, Pressable, Platform, StyleSheet } from "react-native";
import * as PopoverPrimitive from "@rn-primitives/popover";
import Animated from "react-native-reanimated";
import { entering, exiting } from "../animate";
import { AdaptiveView } from "../adaptive-view";
import {
  HapticPressable,
  type PlatformPressableProps,
} from "../haptic-pressable";
import { cn } from "@/lib/utils";

export interface PopoverProps {
  /**
   * The underlying primitive manages open/closed state internally (no
   * controlled `open` prop exists) — `Trigger` opens it, `Close` (or any
   * `PopoverClose`-wrapped row) closes it. `onOpenChange` is a
   * notification callback for callers that want to react to state changes,
   * not a way to force it open/closed from outside.
   */
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
}

export function Popover({ onOpenChange, children }: PopoverProps) {
  return (
    <PopoverPrimitive.Root onOpenChange={onOpenChange}>
      {children}
    </PopoverPrimitive.Root>
  );
}

export interface PopoverTriggerProps extends Omit<
  PlatformPressableProps,
  "children"
> {
  className?: string;
  children?: React.ReactNode;
}

export function PopoverTrigger({
  className,
  children,
  ...props
}: PopoverTriggerProps) {
  return (
    <PopoverPrimitive.Trigger asChild>
      <HapticPressable
        className={cn("", className)}
        hitSlop={8}
        accessible={true}
        accessibilityRole="button"
        {...props}
      >
        {children}
      </HapticPressable>
    </PopoverPrimitive.Trigger>
  );
}

export interface PopoverContentProps extends React.ComponentPropsWithoutRef<
  typeof View
> {
  className?: string;
  children?: React.ReactNode;
  side?: "top" | "bottom";
  sideOffset?: number;
  align?: "start" | "center" | "end";
}

export function PopoverContent({
  className,
  children,
  side = "bottom",
  sideOffset = 8,
  align = "center",
  ...props
}: PopoverContentProps) {
  return (
    // Portal (@radix-ui/react-portal, used internally by Popover.Portal on
    // web) always renders with asChild:true, which means its child must
    // resolve to exactly one React element (Slot's contract) — an Overlay
    // sibling here breaks that ("Primitive.div failed to slot onto its
    // children"). Popover is non-modal anyway (unlike Dialog): Content's own
    // DismissableLayer already handles click-outside-to-close, so there's no
    // need for a dedicated overlay element.
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        side={side}
        sideOffset={sideOffset}
        align={align}
        avoidCollisions
      >
        <Animated.View entering={entering.popIn} exiting={exiting.popOut}>
          <View
            className={cn(
              "w-72 rounded-2xl border border-border overflow-hidden relative p-4 shadow-lg",
              className,
            )}
            {...props}
          >
            <AdaptiveView
              style={StyleSheet.absoluteFillObject}
              blurIntensity={80}
              activate={Platform.OS !== "android"}
              className="bg-card"
              glassEffect="regular"
              opacity={1}
            />
            {children}
          </View>
        </Animated.View>
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  );
}

export function PopoverClose({
  children,
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof Pressable> & {
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <PopoverPrimitive.Close asChild>
      <Pressable
        className={cn("", className)}
        accessible={true}
        accessibilityRole="button"
        {...props}
      >
        {children}
      </Pressable>
    </PopoverPrimitive.Close>
  );
}
