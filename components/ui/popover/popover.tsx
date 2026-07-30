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

/**
 * Where the scale-in animation should radiate from, expressed as a
 * transform-origin percentage pair. Radix's web Content has no exposed
 * trigger measurement to key off, but `side`/`align` alone already say which
 * corner of the content sits nearest the trigger — e.g. side="bottom"
 * align="start" means the content drops down with its top-left corner
 * against the trigger, so it should grow from (0%, 0%). Native could derive
 * a pixel-exact point from the primitive's triggerPosition/contentLayout,
 * but that duplicates useRelativePosition's own flip/collision logic just to
 * get a marginal precision gain over this — same rule on both platforms.
 */
function transformOriginFor(
  side: "top" | "bottom",
  align: "start" | "center" | "end",
): string {
  const y = side === "top" ? "100%" : "0%";
  const x = align === "start" ? "0%" : align === "end" ? "100%" : "50%";
  return `${x} ${y}`;
}

export function PopoverContent({
  className,
  children,
  side = "bottom",
  sideOffset = 8,
  align = "center",
  ...props
}: PopoverContentProps) {
  const { onOpenChange } = PopoverPrimitive.useRootContext();

  return (
    // Radix's real Popover.Portal renders its child via
    // `<PortalPrimitive asChild>`, which Slots onto exactly one React
    // element — passing Overlay and Content in as two siblings throws
    // "Primitive.div failed to slot onto its children" on web. Wrapping both
    // in one plain View keeps Portal's single-child contract intact on web,
    // and is a no-op on native (that Portal has no such constraint; two
    // *separate* Portal calls would be the actual native break, since its
    // portal entry is keyed by `${nativeID}_portal` — a second call would
    // just overwrite the first's registered content). Popover is non-modal,
    // so this overlay is a plain (invisible) hit target for
    // outside-press-to-dismiss, not a dimming backdrop like Dialog's —
    // Content's own DismissableLayer already handles that on web, but native
    // Content only captures touches on itself, nothing listens for taps
    // outside it without this.
    <PopoverPrimitive.Portal>
      <View style={StyleSheet.absoluteFillObject} pointerEvents="box-none">
        <PopoverPrimitive.Overlay
          style={StyleSheet.absoluteFillObject}
          onPress={() => onOpenChange(false)}
        />
        <PopoverPrimitive.Content
          side={side}
          sideOffset={sideOffset}
          align={align}
          avoidCollisions
        >
          <Animated.View
            entering={entering.popIn}
            exiting={exiting.popOut}
            style={{ transformOrigin: transformOriginFor(side, align) }}
          >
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
      </View>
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
