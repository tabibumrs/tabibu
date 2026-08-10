import { useEffect, useState } from "react";
import { View, Text } from "react-native";
import { router } from "expo-router";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { QueueRow } from "@/components/triage/queue-row";
import { usePatientsStore } from "@/store/patients-store";
import type { PatientQueueEntry } from "@/types/patients";

const CONFIG: ScreenLayoutConfig = {
  module: "triage",
  title: "Triage Queue",
  subtitle: "Patients currently queued",
};

/** No stage/status concept exists on the real backend queue (`patient_queues`
 * has only patient_id/service/priority/rank/ticket_number/created_at) — this
 * is a flat, real `GET /patients/queue` list. The previous stage-filtered
 * pills, "Move in queue" action, and patient-picker "Find patient" flow are
 * all gone with it (no stage to move between; patient-picker was removed
 * entirely per the broader cleanup, and this screen is slated for a full
 * redo once real triage-status tracking exists). */
export default function TriageScreen() {
  const fetchQueue = usePatientsStore((s) => s.fetchQueue);
  const patients = usePatientsStore((s) => s.patients);
  const [entries, setEntries] = useState<PatientQueueEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchQueue().then((res) => {
      if (res.ok) setEntries(res.data.data);
      setLoading(false);
    });
  }, [fetchQueue]);

  return (
    <ScreenLayout config={CONFIG}>
      <View className="gap-4 pt-2">
        <View className="overflow-hidden rounded-2xl border border-border bg-card border-continuous">
          {!loading && entries.length === 0 ? (
            <View className="items-center px-4 py-10">
              <Text className="text-sm text-muted-foreground">
                No patients currently queued.
              </Text>
            </View>
          ) : (
            entries.map((entry) => (
              <QueueRow
                key={entry.id}
                entry={entry}
                patient={patients.find((p) => p.id === entry.patient_id)}
                onPressPatient={() =>
                  router.push(`/patients/${entry.patient_id}`)
                }
              />
            ))
          )}
          <View className="px-4 py-3">
            <Text className="text-xs tabular-nums text-muted-foreground">
              {entries.length} patient{entries.length === 1 ? "" : "s"} in queue
            </Text>
          </View>
        </View>
      </View>
    </ScreenLayout>
  );
}
