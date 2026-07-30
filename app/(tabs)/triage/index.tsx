import { useMemo, useState } from "react";
import { View, Text } from "react-native";
import { router } from "expo-router";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import {
  FilterPills,
  type FilterPillOption,
} from "@/components/ui/filter-pills";
import { Button } from "@/components/ui/button";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { QueueRow } from "@/components/triage/queue-row";
import { PatientPicker } from "@/components/patients/patient-picker";
import { RecordVitalsModal } from "@/components/clinical/record-vitals-modal";
import {
  useQueueStore,
  STAGE_LABEL,
  STAGE_ORDER,
  type QueueEntry,
  type Stage,
} from "@/store/queue-store";
import { usePatientsStore } from "@/store/patients-store";
import { Modal, Pressable as RNPressable } from "react-native";
import { useThemeColor } from "@/hooks/use-theme-color";

type FilterValue = "active" | "waiting" | "triage" | "completed";

export default function TriageScreen() {
  const queue = useQueueStore((s) => s.queue);
  const patients = usePatientsStore((s) => s.patients);
  const enqueue = useQueueStore((s) => s.enqueue);
  const primaryColor = useThemeColor("primary");

  const [filter, setFilter] = useState<FilterValue>("active");
  const [findOpen, setFindOpen] = useState(false); // search → open patient chart
  const [collectOpen, setCollectOpen] = useState(false); // search → collect vitals
  const [vitalsFor, setVitalsFor] = useState<{
    patientId: string;
    queueEntryId: string;
  } | null>(null);
  const [actionEntry, setActionEntry] = useState<QueueEntry | null>(null);
  const [moveOpen, setMoveOpen] = useState(false);

  // Built in-component so the hero action can drive local state.
  const config: ScreenLayoutConfig = {
    module: "triage",
    title: "Triage Queue",
    subtitle: "Search a patient to begin intake",
    actions: [
      {
        label: "Collect Vitals",
        icon: "heart.text.square",
        onPress: () => setCollectOpen(true),
      },
    ],
  };

  const counts = useMemo(
    () => ({
      active: queue.filter((e) => e.stage !== "completed").length,
      waiting: queue.filter((e) => e.stage === "waiting").length,
      triage: queue.filter((e) => e.stage === "triage").length,
      completed: queue.filter((e) => e.stage === "completed").length,
    }),
    [queue],
  );

  const options: FilterPillOption[] = [
    { label: "Active", value: "active", count: counts.active },
    { label: "Waiting", value: "waiting", count: counts.waiting },
    { label: "In Triage", value: "triage", count: counts.triage },
    { label: "Completed", value: "completed", count: counts.completed },
  ];

  const filtered = useMemo(() => {
    const sorted = [...queue].sort((a, b) => a.createdAt - b.createdAt);
    if (filter === "active")
      return sorted.filter((e) => e.stage !== "completed");
    return sorted.filter((e) => e.stage === filter);
  }, [queue, filter]);

  // Collect vitals: ensure the patient has an active queue entry, then open the form.
  function startCollectVitals(patientId: string) {
    const existing = queue.find(
      (e) => e.patientId === patientId && e.stage !== "completed",
    );
    const queueEntryId = existing
      ? existing.id
      : enqueue(patientId, "not_urgent");
    setVitalsFor({ patientId, queueEntryId });
  }

  function handleMove(stage: Stage) {
    if (actionEntry) {
      useQueueStore.getState().setStage(actionEntry.id, stage);
    }
    setMoveOpen(false);
    setActionEntry(null);
  }

  return (
    <ScreenLayout config={config}>
      <View className="gap-4 pt-2">
        <View className="flex-row items-center justify-between gap-3">
          <FilterPills
            options={options}
            value={filter}
            onChange={(v) => setFilter(v as FilterValue)}
          />
          <Button
            size="sm"
            variant="outline"
            onPress={() => setFindOpen(true)}
            className="h-9 min-h-0 rounded-full px-4"
            textClassName="text-sm"
            icon={
              <IconSymbol
                name="magnifyingglass"
                size={15}
                color={primaryColor}
              />
            }
          >
            Find patient
          </Button>
        </View>

        <View className="overflow-hidden rounded-2xl border border-border bg-card border-continuous">
          {filtered.length === 0 ? (
            <View className="items-center px-4 py-10">
              <Text className="text-sm text-muted-foreground">
                No patients in this view.
              </Text>
            </View>
          ) : (
            filtered.map((entry) => (
              <QueueRow
                key={entry.id}
                entry={entry}
                patient={patients.find((p) => p.id === entry.patientId)}
                onActionPress={() => setActionEntry(entry)}
                onPressPatient={() =>
                  router.push(`/patients/${entry.patientId}`)
                }
              />
            ))
          )}
          <View className="px-4 py-3">
            <Text className="text-xs tabular-nums text-muted-foreground">
              {counts.active} patient{counts.active === 1 ? "" : "s"} in queue
            </Text>
          </View>
        </View>
      </View>

      {/* Find patient → open their chart */}
      <PatientPicker
        open={findOpen}
        onOpenChange={setFindOpen}
        onSelect={(patientId) => router.push(`/patients/${patientId}`)}
      />

      {/* Collect vitals → pick patient, then vitals form + move-to */}
      <PatientPicker
        open={collectOpen}
        onOpenChange={setCollectOpen}
        onSelect={startCollectVitals}
      />

      <RecordVitalsModal
        open={vitalsFor !== null}
        onClose={() => setVitalsFor(null)}
        patientId={vitalsFor?.patientId}
        queueEntryId={vitalsFor?.queueEntryId}
        showMoveTo
      />

      {/* Action Menu Modal */}
      <Modal
        visible={actionEntry !== null && !moveOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setActionEntry(null)}
      >
        <RNPressable
          className="flex-1 items-center justify-center bg-black/40"
          onPress={() => setActionEntry(null)}
        >
          <RNPressable
            onPress={() => {}}
            className="mx-6 w-72 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl border-continuous"
          >
            <View className="border-b border-border px-4 py-3">
              <Text className="text-base font-semibold text-foreground">
                Actions
              </Text>
            </View>
            <RNPressable
              onPress={() => {
                if (actionEntry) {
                  setVitalsFor({
                    patientId: actionEntry.patientId,
                    queueEntryId: actionEntry.id,
                  });
                }
                setActionEntry(null);
              }}
              className="flex-row items-center gap-3 border-b border-border px-4 py-3 active:bg-accent"
            >
              <IconSymbol
                name="heart.text.square"
                size={17}
                color={primaryColor}
              />
              <Text className="text-sm font-medium text-foreground">
                Record vitals
              </Text>
            </RNPressable>
            <RNPressable
              onPress={() => {
                setMoveOpen(true);
              }}
              className="flex-row items-center gap-3 px-4 py-3 active:bg-accent"
            >
              <IconSymbol
                name="arrow.right.circle"
                size={17}
                color={primaryColor}
              />
              <View className="flex-1">
                <Text className="text-sm font-medium text-foreground">
                  Move in queue
                </Text>
              </View>
              <IconSymbol name="chevron.right" size={13} color="#9ca3af" />
            </RNPressable>
          </RNPressable>
        </RNPressable>
      </Modal>

      {/* Move in queue modal */}
      <Modal
        visible={moveOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMoveOpen(false)}
      >
        <RNPressable
          className="flex-1 items-center justify-center bg-black/40"
          onPress={() => setMoveOpen(false)}
        >
          <RNPressable
            onPress={() => {}}
            className="mx-6 w-80 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl border-continuous"
          >
            <View className="border-b border-border px-4 py-3">
              <Text className="text-base font-semibold text-foreground">
                Move in queue
              </Text>
              <Text className="mt-0.5 text-sm text-muted-foreground">
                Select the next stage for this patient
              </Text>
            </View>
            {STAGE_ORDER.map((stage) => {
              const current = actionEntry?.stage === stage;
              return (
                <RNPressable
                  key={stage}
                  onPress={() => handleMove(stage)}
                  className={`flex-row items-center justify-between border-b border-border px-4 py-3 active:bg-accent ${current ? "bg-accent" : ""}`}
                >
                  <Text
                    className={`text-sm font-medium ${current ? "text-primary" : "text-foreground"}`}
                  >
                    {STAGE_LABEL[stage]}
                  </Text>
                  {current ? (
                    <IconSymbol
                      name="checkmark"
                      size={14}
                      color={primaryColor}
                    />
                  ) : null}
                </RNPressable>
              );
            })}
            <View className="flex-row justify-end gap-2 px-4 py-3">
              <Button
                variant="ghost"
                size="sm"
                onPress={() => setMoveOpen(false)}
                className="h-9 min-h-0 rounded-full px-4"
                textClassName="text-sm"
              >
                Cancel
              </Button>
            </View>
          </RNPressable>
        </RNPressable>
      </Modal>
    </ScreenLayout>
  );
}
