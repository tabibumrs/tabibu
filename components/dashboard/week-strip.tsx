import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { cn } from "@/lib/utils";

const DAY = 24 * 60 * 60 * 1000;

/** The current week (Mon–Sun) as day pills, today selected by default.
 * Selection is local for now — it'll filter the appointments list once
 * that has data behind it. */
export function WeekStrip({
  onSelect,
  bare = false,
}: {
  onSelect?: (date: Date) => void;
  /** No surface of its own — for use inside a card. */
  bare?: boolean;
}) {
  const days = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const monday = new Date(today.getTime() - ((today.getDay() + 6) % 7) * DAY);
    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(monday.getTime() + i * DAY);
      return { date, isToday: date.getTime() === today.getTime() };
    });
  }, []);
  const [selected, setSelected] = useState(() =>
    days.findIndex((d) => d.isToday),
  );

  return (
    <View
      className={cn(
        "flex-row gap-1",
        !bare && "rounded-3xl bg-card p-2 border-continuous",
      )}
    >
      {days.map(({ date, isToday }, i) => {
        const active = i === selected;
        return (
          <HapticPressable
            key={i}
            onPress={() => {
              setSelected(i);
              onSelect?.(date);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={date.toDateString()}
            className={cn(
              "flex-1 items-center gap-0.5 rounded-2xl py-2.5 border-continuous",
              active && "bg-primary",
            )}
          >
            <Text
              className={cn(
                "text-[11px] font-medium uppercase",
                active
                  ? "text-primary-foreground/80"
                  : isToday
                    ? "text-primary"
                    : "text-muted-foreground",
              )}
            >
              {date.toLocaleDateString("en-US", { weekday: "short" })}
            </Text>
            <Text
              className={cn(
                "text-lg font-semibold tabular-nums",
                active ? "text-primary-foreground" : "text-foreground",
              )}
            >
              {date.getDate()}
            </Text>
          </HapticPressable>
        );
      })}
    </View>
  );
}
