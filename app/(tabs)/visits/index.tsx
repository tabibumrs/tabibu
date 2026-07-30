import { useMemo } from "react";
import { View, Text } from "react-native";
import { router } from "expo-router";
import {
  ScreenLayout,
  useScreenLayout,
} from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { QueueRow } from "@/components/triage/queue-row";
import { useQueueStore } from "@/store/queue-store";
import { usePatientsStore } from "@/store/patients-store";

const CONFIG: ScreenLayoutConfig = {
  module: "visits",
  title: "Visits",
  subtitle: "Encounter history",
  tabs: [
    { id: "in_consult", label: "Active" },
    { id: "completed", label: "Completed" },
  ],
};

export default function VisitsScreen() {
  return (
    <ScreenLayout config={CONFIG}>
      <Body />
    </ScreenLayout>
  );
}

function Body() {
  const { activeTab } = useScreenLayout();
  const queue = useQueueStore((s) => s.queue);
  const patients = usePatientsStore((s) => s.patients);
  const advanceStage = useQueueStore((s) => s.advanceStage);

  const stage = activeTab ?? "in_consult";
  const list = useMemo(
    () =>
      queue
        .filter((e) => e.stage === stage)
        .sort((a, b) => b.createdAt - a.createdAt),
    [queue, stage],
  );

  return (
    <View className="gap-4 pt-2">
      <View className="overflow-hidden rounded-2xl border border-border bg-card border-continuous">
        {list.length === 0 ? (
          <View className="items-center px-4 py-10">
            <Text className="text-sm text-muted-foreground">
              No visits in this view.
            </Text>
          </View>
        ) : (
          list.map((entry) => (
            <QueueRow
              key={entry.id}
              entry={entry}
              patient={patients.find((p) => p.id === entry.patientId)}
              onActionPress={() => advanceStage(entry.id)}
              onPressPatient={() =>
                router.push(`/patients/${entry.patientId}`)
              }
            />
          ))
        )}
      </View>
    </View>
  );
}
