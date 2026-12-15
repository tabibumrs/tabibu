import React from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { StatusPill } from "@/components/ui/status-pill";
import { sheets } from "@/lib/sheets/runtime";
import type { DashboardAppointmentItem } from "@/types/dashboard";
import { LIST_CARD_BODY_HEIGHT, SectionCard } from "./section-card";

function time(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

/** Today's appointments — time-led rows, avatar and department, status
 * last; a row opens the appointment sheet. */
export function AppointmentsCard({ appointments }: { appointments: DashboardAppointmentItem[] }) {
  return (
    <SectionCard
      title="Today's appointments"
      subtitle={appointments.length ? `${appointments.length} booked` : undefined}
      bodyHeight={LIST_CARD_BODY_HEIGHT}
      trailing={
        <Button
          variant="link"
          size="sm"
          className="h-auto min-h-0 p-0"
          textClassName="text-sm"
          onPress={() => router.push("/appointments" as never)}
        >
          Calendar
        </Button>
      }
    >
      {appointments.length === 0 ? (
        <Text className="py-3 text-sm text-muted-foreground">Nothing booked for today.</Text>
      ) : (
        <View>
          {appointments.map((a) => (
            <HapticPressable
              key={a.id}
              onPress={() => sheets.open("visits.appointment", { appointmentId: String(a.id) })}
              accessibilityRole="button"
              accessibilityLabel={`${time(a.scheduled_at)}, ${a.given_name} ${a.family_name}`}
              className="flex-row items-center gap-3 rounded-2xl py-3 active:opacity-70"
            >
              <Text className="w-16 text-sm font-semibold tabular-nums text-foreground">
                {time(a.scheduled_at)}
              </Text>
              <Avatar given={a.given_name} family={a.family_name} photoUrl={a.photo_url} size={36} variant="people" />
              <View className="flex-1 gap-0.5">
                <Text className="text-sm font-semibold text-foreground" numberOfLines={1}>
                  {a.given_name} {a.family_name}
                </Text>
                <Text className="text-sm text-muted-foreground" numberOfLines={1}>
                  {a.department || `${a.duration_mins} min`}
                </Text>
              </View>
              <StatusPill status={a.status} size="sm" />
            </HapticPressable>
          ))}
        </View>
      )}
    </SectionCard>
  );
}
