import React, {
  startTransition,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Glass } from "@/components/ui/glass";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { duration, easing } from "@/components/ui/animate";
import { useThemeColor } from "@/hooks/use-theme-color";
import { cn } from "@/lib/utils";

type IconName = React.ComponentProps<typeof IconSymbol>["name"];

export interface FilterStripOption {
  value: string;
  label: string;
  /** Shown after the label — "Failed 2". */
  count?: number;
  /** SF Symbol before the label. */
  icon?: IconName | string;
  /** Anything else before the label — a flag, an avatar. */
  media?: ReactNode;
}

export interface FilterStripProps {
  options: FilterStripOption[];
  value: string;
  onChange: (value: string) => void;
  /**
   * `pill` — plain labels, the selected one inside a sliding glass capsule
   * (Revolut's month switcher). `segment` — the whole strip in a glass
   * bubble, the selected one on a sliding primary fill (the screen tab
   * strip). @default "pill"
   */
  variant?: "pill" | "segment";
  /** @default "md" for pill, "sm" for segment */
  size?: "sm" | "md";
  /** Skip the segment variant's own glass bubble — for a caller that
   * already draws one around the strip. */
  bare?: boolean;
  maxWidth?: number;
  className?: string;
  accessibilityLabel?: string;
}

const GAP = 4;

/**
 * FilterStrip — one horizontal choice row for filters and tabs.
 *
 * Built to feel instant: the press flips local selection (and slides the
 * indicator) in the same frame, and the caller's `onChange` — which usually
 * re-renders a whole list or tab — runs in a transition after it. The
 * indicator and the auto-centring both read each item's own measured
 * `x`/`width`, so neither sums widths nor waits on a FlatList; centring is
 * clamped to the real scroll range and waits until the strip has measured
 * itself (a 0-wide viewport would push the first item half off).
 */
export function FilterStrip({
  options,
  value,
  onChange,
  variant = "pill",
  size,
  bare,
  maxWidth,
  className,
  accessibilityLabel,
}: FilterStripProps) {
  const resolvedSize = size ?? (variant === "segment" ? "sm" : "md");
  const muted = useThemeColor("muted-foreground");
  const fg = useThemeColor("foreground");
  const onPrimary = useThemeColor("primary-foreground");

  // Local selection leads the prop — synced whenever the caller moves it.
  const [selected, setSelected] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);
  if (value !== syncedValue) {
    setSyncedValue(value);
    setSelected(value);
  }

  const scrollRef = useRef<ScrollView>(null);
  const layouts = useRef<Record<string, { x: number; width: number }>>({});
  const [measured, setMeasured] = useState(0); // bumps as items lay out
  const [viewport, setViewport] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const centredOnce = useRef(false);

  const indicatorX = useSharedValue(0);
  const indicatorW = useSharedValue(0);
  const placedOnce = useRef(false);
  const [indicatorReady, setIndicatorReady] = useState(false);

  useEffect(() => {
    const layout = layouts.current[selected];
    if (!layout) return;
    if (!placedOnce.current) {
      indicatorX.value = layout.x;
      indicatorW.value = layout.width;
      placedOnce.current = true;
      setIndicatorReady(true);
    } else {
      const config = { duration: duration.fast, easing: easing.easeOut };
      indicatorX.value = withTiming(layout.x, config);
      indicatorW.value = withTiming(layout.width, config);
    }
    if (viewport === 0 || contentWidth === 0) return;
    const max = Math.max(0, contentWidth - viewport);
    const offset = Math.min(
      max,
      Math.max(0, layout.x + layout.width / 2 - viewport / 2),
    );
    scrollRef.current?.scrollTo({ x: offset, animated: centredOnce.current });
    centredOnce.current = true;
  }, [selected, measured, viewport, contentWidth, indicatorX, indicatorW]);

  const indicatorStyle = useAnimatedStyle(() => ({
    width: indicatorW.value,
    transform: [{ translateX: indicatorX.value }],
  }));

  function press(next: string) {
    if (next === selected) return;
    setSelected(next);
    startTransition(() => onChange(next));
  }

  const itemHeight = resolvedSize === "sm" ? 32 : 40;
  const textClass = resolvedSize === "sm" ? "text-sm" : "text-base";

  const strip = (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      className={cn("grow-0", variant === "segment" && "rounded-full")}
      style={{ maxWidth }}
      contentContainerStyle={styles.content}
      onLayout={(e: LayoutChangeEvent) => {
        const w = e.nativeEvent.layout.width;
        setViewport((prev) => (prev === w ? prev : w));
      }}
      onContentSizeChange={(w) =>
        setContentWidth((prev) => (prev === w ? prev : w))
      }
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
    >
      {indicatorReady ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.indicator, { height: itemHeight }, indicatorStyle]}
        >
          {variant === "pill" ? (
            <Glass
              radius={itemHeight / 2}
              fallbackClassName="bg-card border border-border"
              style={StyleSheet.absoluteFill}
            />
          ) : (
            <View className="flex-1 rounded-full bg-primary" />
          )}
        </Animated.View>
      ) : null}
      {options.map((opt) => {
        const active = opt.value === selected;
        const color = active
          ? variant === "segment"
            ? onPrimary
            : fg
          : muted;
        return (
          <HapticPressable
            key={opt.value}
            onPress={() => press(opt.value)}
            onLayout={(e: LayoutChangeEvent) => {
              const { x, width } = e.nativeEvent.layout;
              const prev = layouts.current[opt.value];
              if (prev && prev.x === x && prev.width === width) return;
              layouts.current[opt.value] = { x, width };
              setMeasured((m) => m + 1);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={
              opt.count != null ? `${opt.label}, ${opt.count}` : opt.label
            }
            className="flex-row items-center justify-center gap-1.5 rounded-full px-4"
            style={{ height: itemHeight }}
          >
            {opt.media}
            {opt.icon ? (
              <IconSymbol name={opt.icon as IconName} size={15} color={color} />
            ) : null}
            <Text
              className={cn(textClass, "font-semibold")}
              style={{ color }}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
            {opt.count != null ? (
              <Text
                className={cn(textClass, "tabular-nums")}
                style={{ color, opacity: 0.7 }}
              >
                {opt.count}
              </Text>
            ) : null}
          </HapticPressable>
        );
      })}
    </ScrollView>
  );

  if (variant !== "segment" || bare) {
    return <View className={cn("self-start", className)}>{strip}</View>;
  }
  return (
    <Glass
      interactive
      radius={999}
      fallbackClassName="bg-card border border-border"
      className={cn("self-start p-1", className)}
    >
      {strip}
    </Glass>
  );
}

const styles = StyleSheet.create({
  content: { gap: GAP, alignItems: "center" },
  indicator: { position: "absolute", left: 0, borderRadius: 999 },
});
