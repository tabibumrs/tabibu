import { Pressable, ScrollView, Text, View } from "react-native";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { cn } from "@/lib/utils";
import type { Patient } from "@/types/patients";
import type { Appointment } from "@/types/visits";
import { STATUS_ACCENT } from "./agenda-item";
import { addDays, sameDay, timeLabel } from "./range";

/** Side-by-side lanes for bookings that overlap in time, so none hides
 * another: each booking takes the first lane free at its start, and every
 * booking in an overlapping cluster is as wide as that cluster's lane count. */
function layoutLanes(appts: Appointment[]) {
  const sorted = [...appts].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  const out = new Map<number, { lane: number; lanes: number }>();
  let cluster: Appointment[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = 0;
  const flush = () => {
    for (const a of cluster) out.set(a.id, { lane: out.get(a.id)!.lane, lanes: laneEnds.length });
    cluster = [];
    laneEnds = [];
  };
  for (const a of sorted) {
    const start = new Date(a.scheduled_at).getTime();
    const end = start + a.duration_mins * 60000;
    if (cluster.length && start >= clusterEnd) flush();
    let lane = laneEnds.findIndex((e) => e <= start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(end);
    } else laneEnds[lane] = end;
    out.set(a.id, { lane, lanes: 1 });
    cluster.push(a);
    clusterEnd = Math.max(clusterEnd, end);
  }
  flush();
  return out;
}

const FIRST_HOUR = 7;
const LAST_HOUR = 19;
const HOUR_H = 56;
const GUTTER = 52;

/**
 * Week (or single-day) time grid for wide screens, after
 * appointments-desktop.jpg: day columns, an hour gutter, each booking a
 * block placed by its start and sized by its length. An empty slot books
 * there; a block opens its appointment.
 */
export function WeekGrid({
  days,
  appointments,
  patients,
  onPressAppointment,
  onPressSlot,
}: {
  /** First day shown. */
  start: Date;
  days: Date[];
  appointments: Appointment[];
  patients: Record<string, Patient>;
  onPressAppointment: (a: Appointment) => void;
  onPressSlot: (day: Date, hour: number) => void;
}) {
  const today = new Date();
  const hours = Array.from({ length: LAST_HOUR - FIRST_HOUR }, (_, i) => FIRST_HOUR + i);

  return (
    <View className="overflow-hidden rounded-3xl bg-card" style={{ borderCurve: "continuous" }}>
      <View className="flex-row px-2 pb-2 pt-3" style={{ paddingLeft: GUTTER }}>
        {days.map((d) => {
          const isToday = sameDay(d, today);
          return (
            <View key={d.toISOString()} className="flex-1 items-center gap-0.5">
              <Text className="text-xs text-muted-foreground">
                {d.toLocaleDateString(undefined, { weekday: "short" })}
              </Text>
              <View className={cn("h-8 min-w-8 items-center justify-center rounded-full px-1", isToday && "bg-primary")}>
                <Text className={cn("text-base font-semibold tabular-nums", isToday ? "text-primary-foreground" : "text-foreground")}>
                  {d.getDate()}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
      <ScrollView style={{ maxHeight: HOUR_H * 9 }} nestedScrollEnabled>
        <View className="flex-row px-2 pb-3">
          <View style={{ width: GUTTER - 8 }}>
            {hours.map((h) => (
              <View key={h} style={{ height: HOUR_H }}>
                <Text className="-mt-2 text-right text-xs text-muted-foreground tabular-nums">
                  {new Date(2000, 0, 1, h).toLocaleTimeString(undefined, { hour: "numeric" })}
                </Text>
              </View>
            ))}
          </View>
          {days.map((day) => {
            const dayAppts = appointments.filter(
              (a) => sameDay(new Date(a.scheduled_at), day) && a.status !== "cancelled",
            );
            const lanes = layoutLanes(dayAppts);
            return (
              <View key={day.toISOString()} className="ms-1 flex-1">
                {hours.map((h) => (
                  <Pressable
                    key={h}
                    onPress={() => onPressSlot(day, h)}
                    accessibilityLabel={`Book ${day.toLocaleDateString()} at ${h}:00`}
                    className="rounded-lg active:bg-muted"
                    style={{ height: HOUR_H }}
                  >
                    <View className="mx-0.5 mt-px h-px bg-muted/70" />
                  </Pressable>
                ))}
                {dayAppts.map((a) => {
                  const at = new Date(a.scheduled_at);
                  const minutes = (at.getHours() - FIRST_HOUR) * 60 + at.getMinutes();
                  if (minutes < 0 || at.getHours() >= LAST_HOUR) return null;
                  const top = (minutes / 60) * HOUR_H;
                  const height = Math.max(24, (a.duration_mins / 60) * HOUR_H - 2);
                  const person = patients[a.patient_id]?.person;
                  const { lane, lanes: count } = lanes.get(a.id) ?? { lane: 0, lanes: 1 };
                  return (
                    <HapticPressable
                      key={a.id}
                      onPress={() => onPressAppointment(a)}
                      accessibilityRole="button"
                      accessibilityLabel={`${timeLabel(a.scheduled_at)} ${person?.given_name ?? ""} ${person?.family_name ?? ""}`}
                      className="absolute flex-row overflow-hidden rounded-xl bg-muted active:opacity-80"
                      style={{
                        top,
                        height,
                        left: `${(lane / count) * 100}%`,
                        width: `${100 / count}%`,
                        paddingHorizontal: 1,
                        borderCurve: "continuous",
                      }}
                    >
                      <View className={cn("w-1", STATUS_ACCENT[a.status] ?? "bg-neutral")} />
                      <View className="flex-1 px-1.5 py-1">
                        <Text className="text-xs font-semibold text-foreground" numberOfLines={1}>
                          {person ? `${person.given_name} ${person.family_name}` : "Patient"}
                        </Text>
                        {height > 34 ? (
                          <Text className="text-[11px] text-muted-foreground tabular-nums" numberOfLines={1}>
                            {timeLabel(a.scheduled_at)}
                          </Text>
                        ) : null}
                      </View>
                    </HapticPressable>
                  );
                })}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

export function weekDays(start: Date, count: number): Date[] {
  return Array.from({ length: count }, (_, i) => addDays(start, i));
}
