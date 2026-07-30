import React, { useState } from "react";
import {
  View,
  Text,
  type LayoutChangeEvent,
  type ViewStyle,
  Platform,
} from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { FAB } from "@/components/ui/fab";
import type { FABProps } from "@/components/ui/fab";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { cn } from "@/lib/utils";

const STAGGER_MS = 60;
const FADE_MS = 150;
const GAP = 10; // matches gap-2.5
const IsWeb = Platform.OS === "web";

export type ActionSide = "up" | "down" | "left" | "right";

export interface ActionButtonItem {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  variant?: FABProps["variant"];
}

export type ActionLabelPosition = "left" | "right";

export interface ActionButtonProps {
  items: ActionButtonItem[];
  icon?: React.ReactNode;
  size?: NonNullable<FABProps["size"]>;
  side?: ActionSide;
  labelPosition?: ActionLabelPosition;
  className?: string;
  onLayout?: (e: LayoutChangeEvent) => void;
}

// Pixel height/width of each FAB size variant.
const FAB_SIZE_PX: Record<NonNullable<FABProps["size"]>, number> = {
  sm: 48,
  md: 56,
  lg: 64,
  extended: 56,
};

// Items are absolutely positioned so they float outside the root View's
// layout bounds. This keeps the root View trigger-sized, which prevents the
// GestureDetector hit area from covering the invisible items space.
function itemsContainerStyle(
  side: ActionSide,
  triggerPx: number,
  labelPosition: ActionLabelPosition,
): ViewStyle {
  const shared = { position: "absolute" as const, gap: GAP };
  switch (side) {
    case "up":
      return {
        ...shared,
        bottom: triggerPx + GAP,
        ...(labelPosition === "left"
          ? { right: 0, alignItems: "flex-end" as const }
          : { left: 0, alignItems: "flex-start" as const }),
        flexDirection: "column-reverse",
      };
    case "down":
      return {
        ...shared,
        top: triggerPx + GAP,
        ...(labelPosition === "left"
          ? { right: 0, alignItems: "flex-end" as const }
          : { left: 0, alignItems: "flex-start" as const }),
        flexDirection: "column",
      };
    case "left":
      return {
        ...shared,
        right: triggerPx + GAP,
        top: 0,
        flexDirection: "row-reverse",
        alignItems: "center",
      };
    case "right":
      return {
        ...shared,
        left: triggerPx + GAP,
        top: 0,
        flexDirection: "row",
        alignItems: "center",
      };
  }
}

// How far each item is nudged toward the trigger when closed.
const CLOSED_OFFSET: Record<ActionSide, number> = {
  up: 12,
  down: -12,
  left: 12,
  right: -12,
};

const ITEM_CLASS: Record<ActionSide, string> = {
  up: "flex-row items-center gap-3",
  down: "flex-row items-center gap-3",
  left: "flex-col items-center gap-1",
  right: "flex-col items-center gap-1",
};

interface ActionItemProps {
  item: ActionButtonItem;
  index: number;
  totalItems: number;
  side: ActionSide;
  labelPosition: ActionLabelPosition;
  progress: SharedValue<number>;
  onPress: () => void;
}

function ActionItemLabel({ label, compact }: { label: string; compact?: boolean }) {
  return (
    <View
      className={cn(
        "flex rounded-xl border border-border bg-card px-3 py-1.5 shadow-sm border-continuous",
        IsWeb && "flex flex-1 w-max",
      )}
      style={{ maxHeight: 32 }}
    >
      <Text
        className={cn(
          "font-medium text-foreground",
          compact ? "text-xs text-center" : "text-sm",
        )}
      >
        {label}
      </Text>
    </View>
  );
}

function ActionItem({
  item,
  index,
  totalItems,
  side,
  labelPosition,
  progress,
  onPress,
}: ActionItemProps) {
  const totalMs = (totalItems - 1) * STAGGER_MS + FADE_MS;
  const s = (index * STAGGER_MS) / totalMs;
  const e = Math.min((index * STAGGER_MS + FADE_MS) / totalMs, 1);
  const offset = CLOSED_OFFSET[side];
  const isVertical = side === "up" || side === "down";

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [s, e], [0, 1], "clamp"),
    transform: isVertical
      ? [
          {
            translateY: interpolate(
              progress.value,
              [0, 1],
              [offset, 0],
              "clamp",
            ),
          },
        ]
      : [
          {
            translateX: interpolate(
              progress.value,
              [0, 1],
              [offset, 0],
              "clamp",
            ),
          },
        ],
  }));

  const labelBeforeIcon = isVertical && labelPosition === "left";

  return (
    <Animated.View style={style} className={ITEM_CLASS[side]}>
      {labelBeforeIcon ? (
        <ActionItemLabel label={item.label} compact={!isVertical} />
      ) : null}
      <FAB
        size="sm"
        position="none"
        variant={item.variant ?? "default"}
        icon={item.icon}
        onPress={onPress}
      />
      {!labelBeforeIcon ? (
        <ActionItemLabel label={item.label} compact={!isVertical} />
      ) : null}
    </Animated.View>
  );
}

export function ActionButton({
  items,
  icon,
  size = "md",
  side = "down",
  labelPosition = "left",
  className,
  onLayout,
}: ActionButtonProps) {
  const [open, setOpen] = useState(false);
  const progress = useSharedValue(0);
  const totalMs = (items.length - 1) * STAGGER_MS + FADE_MS;

  function toggle() {
    const next = !open;
    setOpen(next);
    progress.value = withTiming(next ? 1 : 0, { duration: totalMs });
  }

  return (
    // overflow:visible lets absolutely-positioned items render outside this
    // view's bounds. collapsable:false keeps the native view alive for RNGH.
    // The root stays trigger-sized so GestureDetector's hit area never covers
    // the invisible items space.
    <View
      onLayout={onLayout}
      collapsable={false}
      style={{ overflow: "visible" }}
      className={className}
    >
      <FAB
        size={size}
        position="none"
        variant={open ? "destructive" : "default"}
        icon={
          open ? (
            <IconSymbol name="xmark" size={20} color="#ffffff" />
          ) : (
            (icon ?? (
              <IconSymbol name="line.3.horizontal" size={20} color="#ffffff" />
            ))
          )
        }
        onPress={toggle}
        accessibilityLabel={open ? "Close actions" : "Open actions"}
      />

      <View
        style={itemsContainerStyle(side, FAB_SIZE_PX[size], labelPosition)}
        pointerEvents={open ? "box-none" : "none"}
      >
        {items.map((item, i) => (
          <ActionItem
            key={i}
            item={item}
            index={i}
            totalItems={items.length}
            side={side}
            labelPosition={labelPosition}
            progress={progress}
            onPress={() => {
              toggle();
              item.onPress();
            }}
          />
        ))}
      </View>
    </View>
  );
}
