import { useMemo } from "react";
import { View, Text } from "react-native";
import { router } from "expo-router";
import {
  ScreenLayout,
  useScreenLayout,
} from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { QueueRow } from "@/components/clinic/queue-row";
import { useClinicStore, type Stage } from "@/store/clinic-store";

const CONFIG: ScreenLayoutConfig = {
  module: "clinical-operations",
  title: "Consultations",
  subtitle: "Patients ready to be seen",
  tabs: [
    { id: "ready_for_consult", label: "Ready" },
    { id: "in_consult", label: "In Consultation" },
    { id: "completed", label: "Completed" },
  ],
};

export default function ClinicalOperationsScreen() {
  return (
    <ScreenLayout config={CONFIG}>
      <Body />
    </ScreenLayout>
  );
}

function Body() {
  const { activeTab } = useScreenLayout();
  const queue = useClinicStore((s) => s.queue);
  const patientById = useClinicStore((s) => s.patientById);
  const advanceStage = useClinicStore((s) => s.advanceStage);

  const stage = (activeTab || "ready_for_consult") as Stage;
  const list = useMemo(
    () =>
      queue
        .filter((e) => e.stage === stage)
        .sort((a, b) => a.createdAt - b.createdAt),
    [queue, stage],
  );

  return (
    <View className="gap-4 pt-2">
      <View className="overflow-hidden rounded-2xl border border-border bg-card">
        {list.length === 0 ? (
          <View className="items-center px-4 py-10">
            <Text className="text-sm text-muted-foreground">
              No patients in this stage.
            </Text>
          </View>
        ) : (
          list.map((entry) => (
            <QueueRow
              key={entry.id}
              entry={entry}
              patient={patientById(entry.patientId)}
              onActionPress={() => advanceStage(entry.id)}
              onPressPatient={() => router.push(`/patients/${entry.patientId}`)}
            />
          ))
        )}
      </View>
    </View>
  );
}
