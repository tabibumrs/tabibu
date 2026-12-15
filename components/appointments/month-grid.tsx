import { Text, View } from "react-native";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { cn } from "@/lib/utils";
import type { Patient } from "@/types/patients";
import type { Appointment } from "@/types/visits";
import { STATUS_ACCENT } from "./agenda-item";
import { addDays, sameDay, startOfMonth, startOfWeek, timeLabel } from "./range";

/**
 * Month grid — six weeks from the Monday before the 1st. Wide screens show
 * the first two bookings per day as chips (+N more); phones show a dot per
 * booking. Pressing a day selects it (its agenda renders beside/below).
 */
export function MonthGrid({
  anchor,
  selected,
  appointments,
  patients,
  compact,
  onSelectDay,
}: {
  anchor: Date;
  selected: Date;
  appointments: Appointment[];
  patients: Record<string, Patient>;
  compact: boolean;
  onSelectDay: (day: Date) => void;
}) {
  const first = startOfWeek(startOfMonth(anchor));
  const today = new Date();
  const days = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  const byDay = new Map<string, Appointment[]>();
  for (const a of appointments) {
    const key = new Date(a.scheduled_at).toDateString();
    byDay.set(key, [...(byDay.get(key) ?? []), a]);
  }

  return (
    <View className="gap-1 rounded-3xl bg-card p-3" style={{ borderCurve: "continuous" }}>
      <View className="flex-row">
        {days.slice(0, 7).map((d) => (
          <Text key={d.getDay()} className="flex-1 text-center text-xs text-muted-foreground">
            {d.toLocaleDateString(undefined, { weekday: compact ? "narrow" : "short" })}
          </Text>
        ))}
      </View>
      {Array.from({ length: 6 }, (_, w) => (
        <View key={w} className="flex-row gap-1">
          {days.slice(w * 7, w * 7 + 7).map((d) => {
            const inMonth = d.getMonth() === anchor.getMonth();
            const isToday = sameDay(d, today);
            const isSelected = sameDay(d, selected);
            const items = (byDay.get(d.toDateString()) ?? []).sort((a, b) =>
              a.scheduled_at.localeCompare(b.scheduled_at),
            );
            return (
              <HapticPressable
                key={d.toISOString()}
                onPress={() => onSelectDay(d)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${d.toDateString()}, ${items.length} appointments`}
                className={cn(
                  "flex-1 rounded-2xl p-1.5 active:opacity-70",
                  compact ? "h-12 items-center" : "min-h-24",
                  isSelected ? "bg-primary/10" : "bg-transparent",
                )}
                style={{ borderCurve: "continuous" }}
              >
                <View
                  className={cn(
                    "h-7 min-w-7 items-center justify-center self-center rounded-full px-1",
                    !compact && "self-start",
                    isToday && "bg-primary",
                  )}
                >
                  <Text
                    className={cn(
                      "text-sm font-medium tabular-nums",
                      isToday ? "text-primary-foreground" : inMonth ? "text-foreground" : "text-muted-foreground/60",
                    )}
                  >
                    {d.getDate()}
                  </Text>
                </View>
                {compact ? (
                  <View className="mt-0.5 flex-row gap-0.5">
                    {items.slice(0, 3).map((a) => (
                      <View key={a.id} className={cn("h-1.5 w-1.5 rounded-full", STATUS_ACCENT[a.status] ?? "bg-neutral")} />
                    ))}
                  </View>
                ) : (
                  <View className="mt-1 gap-1">
                    {items.slice(0, 2).map((a) => {
                      const person = patients[a.patient_id]?.person;
                      return (
                        <View key={a.id} className="flex-row items-center gap-1 overflow-hidden rounded-lg bg-muted px-1.5 py-0.5">
                          <View className={cn("h-1.5 w-1.5 rounded-full", STATUS_ACCENT[a.status] ?? "bg-neutral")} />
                          <Text className="flex-1 text-[11px] text-foreground" numberOfLines={1}>
                            {timeLabel(a.scheduled_at)} {person?.given_name ?? ""}
                          </Text>
                        </View>
                      );
                    })}
                    {items.length > 2 ? (
                      <Text className="px-1 text-[11px] text-muted-foreground">+{items.length - 2} more</Text>
                    ) : null}
                  </View>
                )}
              </HapticPressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
