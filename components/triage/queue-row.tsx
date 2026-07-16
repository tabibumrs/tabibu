import React from "react";
import { View, Text, Pressable } from "react-native";
import { Avatar } from "@/components/ui/avatar";
import { StatusPill } from "@/components/ui/status-pill";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { STAGE_LABEL, type QueueEntry } from "@/store/queue-store";
import type { ClinicPatient, Priority } from "@/store/patients-store";
import { listName, waitSince } from "@/lib/format";
import { useThemeColor } from "@/hooks/use-theme-color";

/** Left accent colour communicates triage urgency at a glance. */
const PRIORITY_ACCENT: Record<Priority, string> = {
  emergency: "bg-danger",
  urgent: "bg-warning",
  not_urgent: "bg-transparent",
};

interface QueueRowProps {
  entry: QueueEntry;
  patient?: ClinicPatient;
  onActionPress?: () => void;
  onPressPatient?: () => void;
}

export function QueueRow({
  entry,
  patient,
  onActionPress,
  onPressPatient,
}: QueueRowProps) {
  const primaryColor = useThemeColor("primary");
  return (
    <View className="flex-row items-center border-b border-border">
      <View
        className={`h-full w-1 self-stretch ${PRIORITY_ACCENT[entry.priority]}`}
      />

      <Pressable
        onPress={onPressPatient}
        className="flex-1 flex-row items-center gap-3 py-3 pl-3 pr-4 active:bg-accent"
      >
        <Text className="w-10 font-mono text-[11px] text-muted-foreground">
          {entry.ticket}
        </Text>

        <Avatar
          given={patient?.givenName}
          family={patient?.familyName}
          size={34}
        />

        <View className="flex-1 min-w-0">
          <Text className="font-semibold text-foreground" numberOfLines={1}>
            {listName(patient?.givenName, patient?.familyName)}
          </Text>
          <Text className="text-xs text-muted-foreground" numberOfLines={1}>
            {patient?.complaint ?? entry.service}
          </Text>
        </View>

        <View className="hidden w-24 md:flex">
          <StatusPill status={entry.priority} size="sm" />
        </View>

        <View className="w-32 items-start">
          <StatusPill
            status={entry.stage}
            label={STAGE_LABEL[entry.stage]}
            size="sm"
          />
        </View>

        <Text className="hidden w-14 text-xs text-muted-foreground md:flex">
          {waitSince(entry.createdAt)}
        </Text>

        <Pressable
          onPress={onActionPress}
          className="h-8 w-8 items-center justify-center rounded-full bg-accent active:bg-accent/80"
          accessibilityRole="button"
          accessibilityLabel="Actions"
        >
          <IconSymbol name="ellipsis" size={16} color={primaryColor} />
        </Pressable>
      </Pressable>
    </View>
  );
}
