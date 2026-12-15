import { Text, View } from "react-native";
import { Avatar } from "@/components/ui/avatar";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { StatusPill } from "@/components/ui/status-pill";
import { cn } from "@/lib/utils";
import { listName } from "@/lib/format";
import type { Patient } from "@/types/patients";
import type { Appointment } from "@/types/visits";
import { timeLabel } from "./range";

/** The left accent per status — status tokens, meaning-bound to the enum. */
export const STATUS_ACCENT: Record<string, string> = {
  scheduled: "bg-info",
  rescheduled: "bg-warning",
  ongoing: "bg-primary",
  completed: "bg-success",
  cancelled: "bg-neutral",
};

/**
 * One booking in an agenda list (after appointments-desktop.jpg's side
 * rail): a status-coloured edge, the time and length, who, where. Tapping
 * opens the appointment sheet.
 */
export function AgendaItem({
  appointment,
  patient,
  department,
  onPress,
}: {
  appointment: Appointment;
  patient?: Patient;
  department?: string;
  onPress: () => void;
}) {
  const person = patient?.person;
  const name = listName(person?.given_name, person?.family_name) || "Patient";
  const cancelled = appointment.status === "cancelled";
  return (
    <HapticPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${timeLabel(appointment.scheduled_at)}, ${name}, ${appointment.status}`}
      className="flex-row overflow-hidden rounded-2xl bg-card active:opacity-80"
      style={{ borderCurve: "continuous" }}
    >
      <View className={cn("w-1", STATUS_ACCENT[appointment.status] ?? "bg-neutral")} />
      <View className="flex-1 flex-row items-center gap-3 px-3.5 py-3">
        <View className="w-16">
          <Text className={cn("text-base font-semibold tabular-nums text-foreground", cancelled && "line-through text-muted-foreground")}>
            {timeLabel(appointment.scheduled_at)}
          </Text>
          <Text className="text-xs text-muted-foreground tabular-nums">
            {appointment.duration_mins} min
          </Text>
        </View>
        <Avatar
          given={person?.given_name}
          family={person?.family_name}
          photoUrl={person?.photo_url}
          size={36}
        />
        <View className="min-w-0 flex-1">
          <Text className="text-base font-medium text-foreground" numberOfLines={1}>
            {name}
          </Text>
          {department ? (
            <Text className="text-sm text-muted-foreground" numberOfLines={1}>
              {department}
            </Text>
          ) : null}
        </View>
        <StatusPill status={appointment.status} size="sm" />
      </View>
    </HapticPressable>
  );
}
