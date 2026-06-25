import React, { useState } from "react";
import { View, Text, type LayoutChangeEvent } from "react-native";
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

export type ActionSide = "up" | "down" | "left" | "right";

export interface ActionButtonItem {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  variant?: FABProps["variant"];
}

export interface ActionButtonProps {
  items: ActionButtonItem[];
  icon?: React.ReactNode;
  size?: FABProps["size"];
  side?: ActionSide;
  className?: string;
  onLayout?: (e: LayoutChangeEvent) => void;
}

const CONTAINER_CLASS: Record<ActionSide, string> = {
  up:    "flex-col-reverse items-end gap-2.5",
  down:  "flex-col items-end gap-2.5",
  left:  "flex-row-reverse items-center gap-2.5",
  right: "flex-row items-center gap-2.5",
};

const ITEM_CLASS: Record<ActionSide, string> = {
  up:    "flex-row items-center gap-3",
  down:  "flex-row items-center gap-3",
  left:  "flex-col items-center gap-1",
  right: "flex-col items-center gap-1",
};

// How far each item is nudged toward the trigger when closed.
// Sign points from the item back to the trigger.
const CLOSED_OFFSET: Record<ActionSide, number> = {
  up:    12,  // items live above trigger → start lower (positive Y = down)
  down:  -12, // items live below trigger → start higher (negative Y = up)
  left:  12,  // items live left of trigger → start right (positive X)
  right: -12, // items live right of trigger → start left (negative X)
};

interface ActionItemProps {
  item: ActionButtonItem;
  index: number;
  totalItems: number;
  side: ActionSide;
  progress: SharedValue<number>;
  onPress: () => void;
}

function ActionItem({ item, index, totalItems, side, progress, onPress }: ActionItemProps) {
  const totalMs = (totalItems - 1) * STAGGER_MS + FADE_MS;
  const s = (index * STAGGER_MS) / totalMs;
  const e = Math.min((index * STAGGER_MS + FADE_MS) / totalMs, 1);
  const offset = CLOSED_OFFSET[side];
  const isV = side === "up" || side === "down";
  const isVertical = isV;

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [s, e], [0, 1], "clamp"),
    transform: isV
      ? [{ translateY: interpolate(progress.value, [0, 1], [offset, 0], "clamp") }]
      : [{ translateX: interpolate(progress.value, [0, 1], [offset, 0], "clamp") }],
  }));

  return (
    <Animated.View style={style} className={ITEM_CLASS[side]}>
      {isVertical && (
        <View className="rounded-xl border border-border bg-card px-3 py-1.5 shadow-sm">
          <Text className="text-sm font-medium text-foreground">{item.label}</Text>
        </View>
      )}
      <FAB
        size="sm"
        position="none"
        variant={item.variant ?? "default"}
        icon={item.icon}
        onPress={onPress}
      />
      {!isVertical && (
        <Text className="text-xs font-medium text-foreground text-center">
          {item.label}
        </Text>
      )}
    </Animated.View>
  );
}

export function ActionButton({
  items,
  icon,
  size = "md",
  side = "down",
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
    <View
      onLayout={onLayout}
      collapsable={false}
      className={cn(CONTAINER_CLASS[side], className)}
    >
      <FAB
        size={size}
        position="none"
        variant={open ? "destructive" : "default"}
        icon={
          open
            ? <IconSymbol name="xmark" size={20} color="#ffffff" />
            : (icon ?? <IconSymbol name="line.3.horizontal" size={20} color="#ffffff" />)
        }
        onPress={toggle}
        accessibilityLabel={open ? "Close actions" : "Open actions"}
      />

      {/* Always rendered — progress drives opacity+translate so React never unmounts items. */}
      <View
        className={cn(CONTAINER_CLASS[side])}
        pointerEvents={open ? "box-none" : "none"}
      >
        {items.map((item, i) => (
          <ActionItem
            key={i}
            item={item}
            index={i}
            totalItems={items.length}
            side={side}
            progress={progress}
            onPress={() => { toggle(); item.onPress(); }}
          />
        ))}
      </View>
    </View>
  );
}
