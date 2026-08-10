import React from "react";
import { View, Text, Pressable } from "react-native";
import { Avatar } from "@/components/ui/avatar";
import { StatusPill } from "@/components/ui/status-pill";
import type { PatientQueueEntry, Patient } from "@/types/patients";
import type { Priority } from "@/types/enums";
import { listName, waitSince } from "@/lib/format";

/** Left accent colour communicates triage urgency at a glance. */
const PRIORITY_ACCENT: Record<Priority, string> = {
  emergency: "bg-danger",
  urgent: "bg-warning",
  not_urgent: "bg-transparent",
};

interface QueueRowProps {
  entry: PatientQueueEntry;
  patient?: Patient;
  onPressPatient?: () => void;
}

export function QueueRow({ entry, patient, onPressPatient }: QueueRowProps) {
  const person = patient?.person;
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
          {entry.ticket_number ?? "—"}
        </Text>

        <Avatar
          given={person?.given_name}
          family={person?.family_name}
          size={34}
        />

        <View className="flex-1 min-w-0">
          <Text className="font-semibold text-foreground" numberOfLines={1}>
            {listName(person?.given_name, person?.family_name)}
          </Text>
          <Text className="text-xs text-muted-foreground" numberOfLines={1}>
            {entry.service}
          </Text>
        </View>

        <View className="w-24 items-start">
          <StatusPill status={entry.priority} size="sm" />
        </View>

        <Text className="hidden w-14 text-xs text-muted-foreground md:flex">
          {waitSince(new Date(entry.created_at).getTime())}
        </Text>
      </Pressable>
    </View>
  );
}
