import React, { useState } from "react";
import { Text, View } from "react-native";
import { Avatar } from "@/components/ui/avatar";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { toast } from "@/components/ui/toast";
import { useThemeColor } from "@/hooks/use-theme-color";
import { usePrivilege } from "@/hooks/use-privilege";
import { withAlpha } from "@/lib/color";
import { nav } from "@/lib/navigation";
import { useVisitsStore } from "@/store/visits-store";
import type { DashboardAppointmentItem } from "@/types/dashboard";
import { SectionCard } from "./section-card";

function startsIn(iso: string): string {
  const mins = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
  if (mins <= 0) return "Now";
  if (mins < 60) return `In ${mins} min`;
  if (mins < 24 * 60) return `In ${Math.round(mins / 60)} h`;
  return new Date(iso).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

/**
 * The featured "Up next" card — the next booked appointment, large, with
 * one button straight into it: Check in opens the visit and goes to the
 * patient's chart.
 */
export function NextAppointmentCard({
  appointment: a,
  onCheckedIn,
}: {
  appointment?: DashboardAppointmentItem;
  onCheckedIn?: () => void;
}) {
  const muted = useThemeColor("muted-foreground");
  const primary = useThemeColor("primary");
  const onPrimary = useThemeColor("primary-foreground");
  const canCheckIn = usePrivilege("visits:write");
  const [busy, setBusy] = useState(false);

  if (!a) {
    return (
      <SectionCard title="Up next">
        <Text className="py-3 text-sm text-muted-foreground">No upcoming appointments.</Text>
      </SectionCard>
    );
  }

  const at = new Date(a.scheduled_at);
  async function checkIn() {
    setBusy(true);
    const res = await useVisitsStore.getState().checkInAppointment(a!.id);
    setBusy(false);
    if (!res.ok) {
      toast.error("Couldn't check in", { description: res.error });
      return;
    }
    toast.success("Checked in", { description: `${a!.given_name} ${a!.family_name}'s visit is open.` });
    onCheckedIn?.();
    nav.patient(a!.patient_id, `${a!.given_name} ${a!.family_name}`);
  }

  return (
    <SectionCard
      title="Up next"
      trailing={
        <View className="rounded-full px-2.5 py-1" style={{ backgroundColor: withAlpha(primary, 0.12) }}>
          <Text className="text-xs font-semibold" style={{ color: primary }}>
            {startsIn(a.scheduled_at)}
          </Text>
        </View>
      }
    >
      <HapticPressable
        onPress={() => nav.patient(a.patient_id, `${a.given_name} ${a.family_name}`)}
        accessibilityRole="button"
        className="items-center gap-3 py-4 active:opacity-80"
      >
        <Avatar given={a.given_name} family={a.family_name} photoUrl={a.photo_url} size={96} variant="people" />
        <Text className="text-2xl font-semibold tracking-tight text-foreground">
          {a.given_name} {a.family_name}
        </Text>
      </HapticPressable>

      <View className="gap-2.5 rounded-2xl bg-muted/60 p-4 border-continuous">
        <Detail
          icon="clock"
          color={muted}
          label={`${at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} · ${a.duration_mins} min`}
        />
        {a.department ? <Detail icon="building.2" color={muted} label={a.department} /> : null}
      </View>

      {canCheckIn ? (
        <HapticPressable
          glass
          interactive
          hapticsDisabled={false}
          backgroundColor="primary"
          radius={16}
          disabled={busy}
          onPress={checkIn}
          accessibilityRole="button"
          className="mt-1 h-12 flex-row items-center justify-center gap-2"
        >
          <IconSymbol name="play.fill" size={14} color={onPrimary} />
          <Text className="text-base font-semibold text-primary-foreground">
            {busy ? "Checking in…" : "Check in"}
          </Text>
        </HapticPressable>
      ) : null}
    </SectionCard>
  );
}

function Detail({ icon, color, label }: { icon: string; color: string; label: string }) {
  return (
    <View className="flex-row items-start gap-2.5">
      <View className="pt-0.5">
        <IconSymbol name={icon as never} size={14} color={color} />
      </View>
      <Text className="flex-1 text-sm text-foreground">{label}</Text>
    </View>
  );
}
