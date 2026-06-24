import React, { useState } from "react";
import { View, Text, Pressable, Modal } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Button } from "@/components/ui/button";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useChartWorkspace, type ChartPanel } from "@/store/chart-workspace";
import {
  useClinicStore,
  type Stage,
  STAGE_LABEL,
  STAGE_ORDER,
} from "@/store/clinic-store";
import { OrderBasketPanel } from "./order-basket-panel";
import { VisitNotePanel } from "./visit-note-panel";
import { ClinicalFormsPanel } from "./clinical-forms-panel";
import { RecordVitalsModal } from "@/components/clinic/record-vitals-modal";

const RAIL: { panel: ChartPanel; icon: string; label: string }[] = [
  { panel: "orders", icon: "cart", label: "Order basket" },
  { panel: "note", icon: "pencil", label: "Visit note" },
  { panel: "forms", icon: "doc.text", label: "Clinical forms" },
  { panel: "vitals", icon: "heart.text.square", label: "Record vitals" },
];

/** Unused. Consider removing. 
 * 
 * const CHART_ACTIONS: { panel: ChartPanel; icon: string; label: string }[] = [
  { panel: "orders", icon: "cart", label: "Add orders" },
  { panel: "note", icon: "pencil", label: "Add visit note" },
  { panel: "forms", icon: "doc.text", label: "Clinical forms" },
  { panel: "vitals", icon: "heart.text.square", label: "Record vitals" },
];
 * 
*/

const MOVE_STAGES = STAGE_ORDER;

export function PatientWorkspace({ patientId }: { patientId: string }) {
  const insets = useSafeAreaInsets();
  const { md } = useBreakpoint();
  const panel = useChartWorkspace((s) => s.panel);
  const actionsOpen = useChartWorkspace((s) => s.actionsOpen);
  const open = useChartWorkspace((s) => s.open);
  const close = useChartWorkspace((s) => s.close);
  const setActions = useChartWorkspace((s) => s.setActions);

  const patient = useClinicStore((s) =>
    s.patients.find((p) => p.id === patientId),
  );
  const queue = useClinicStore((s) => s.queue);
  const startVisit = useClinicStore((s) => s.startVisit);
  const endVisit = useClinicStore((s) => s.endVisit);
  const setStage = useClinicStore((s) => s.setStage);

  const [moveOpen, setMoveOpen] = useState(false);

  const activeEntry = queue.find(
    (e) => e.patientId === patientId && e.stage !== "completed",
  );
  const hasActiveVisit = patient?.hasActiveVisit ?? false;

  function handleVisitToggle() {
    setActions(false);
    if (hasActiveVisit) {
      endVisit(patientId);
    } else {
      startVisit(patientId);
    }
  }

  function handleMove(stage: Stage) {
    if (activeEntry) {
      setStage(activeEntry.id, stage);
    }
    setMoveOpen(false);
  }

  return (
    <>
      {/* Fixed right rail (md+) */}
      {md ? (
        <View
          pointerEvents="box-none"
          style={{ position: "absolute", right: 10, top: insets.top + 90 }}
        >
          <View className="gap-1.5 rounded-full border border-border bg-card p-1.5 shadow">
            {RAIL.map((item) => {
              const active = panel === item.panel;
              return (
                <Pressable
                  key={item.panel}
                  onPress={() => open(item.panel)}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  className={`h-10 w-10 items-center justify-center rounded-full ${active ? "bg-accent" : "active:bg-accent"}`}
                >
                  <IconSymbol
                    name={item.icon as any}
                    size={18}
                    color="#7C3AED"
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Actions dropdown */}
      <Modal
        visible={actionsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setActions(false)}
      >
        <Pressable
          className="flex-1 bg-black/30"
          onPress={() => setActions(false)}
        >
          <Pressable
            onPress={() => {}}
            style={{
              marginTop: insets.top + 64,
              marginRight: 16,
              alignSelf: "flex-end",
            }}
            className="w-72 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
          >
            {/* Visit section */}
            <View className="border-b border-border px-4 py-2">
              <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Visit
              </Text>
            </View>
            <Pressable
              onPress={handleVisitToggle}
              className="flex-row items-center gap-3 border-b border-border px-4 py-3 active:bg-accent"
            >
              <IconSymbol
                name={hasActiveVisit ? "xmark.circle" : "play.circle"}
                size={17}
                color={hasActiveVisit ? "#DC2626" : "#7C3AED"}
              />
              <Text
                className={`text-sm font-medium ${hasActiveVisit ? "text-danger" : "text-foreground"}`}
              >
                {hasActiveVisit ? "End active visit" : "Start visit"}
              </Text>
              {hasActiveVisit ? (
                <View className="ml-auto rounded-full bg-success-soft px-2 py-0.5">
                  <Text className="text-[10px] font-semibold text-success">
                    Active
                  </Text>
                </View>
              ) : null}
            </Pressable>

            {activeEntry ? (
              <Pressable
                onPress={() => {
                  setActions(false);
                  setMoveOpen(true);
                }}
                className="flex-row items-center gap-3 border-b border-border px-4 py-3 active:bg-accent"
              >
                <IconSymbol
                  name="arrow.right.circle"
                  size={17}
                  color="#7C3AED"
                />
                <View className="flex-1">
                  <Text className="text-sm font-medium text-foreground">
                    Move in queue
                  </Text>
                  <Text className="text-xs text-muted-foreground">
                    {STAGE_LABEL[activeEntry.stage]}
                  </Text>
                </View>
                <IconSymbol name="chevron.right" size={13} color="#9ca3af" />
              </Pressable>
            ) : null}

            {/* Patient section */}
            <View className="border-t border-border px-4 py-2">
              <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Patient
              </Text>
            </View>
            <Pressable
              onPress={() => setActions(false)}
              className="flex-row items-center gap-3 border-t border-border px-4 py-3 active:bg-accent"
            >
              <IconSymbol name="pencil" size={17} color="#7C3AED" />
              <Text className="text-sm font-medium text-foreground">
                Edit information
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Move in queue modal */}
      <Modal
        visible={moveOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMoveOpen(false)}
      >
        <Pressable
          className="flex-1 items-center justify-center bg-black/40"
          onPress={() => setMoveOpen(false)}
        >
          <Pressable
            onPress={() => {}}
            className="mx-6 w-80 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
          >
            <View className="border-b border-border px-4 py-3">
              <Text className="text-base font-semibold text-foreground">
                Move in queue
              </Text>
              <Text className="mt-0.5 text-sm text-muted-foreground">
                Select the next stage for this patient
              </Text>
            </View>
            {MOVE_STAGES.map((stage) => {
              const current = activeEntry?.stage === stage;
              return (
                <Pressable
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
                    <IconSymbol name="checkmark" size={14} color="#7C3AED" />
                  ) : null}
                </Pressable>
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
          </Pressable>
        </Pressable>
      </Modal>

      {/* Slide-in panels */}
      <OrderBasketPanel
        open={panel === "orders"}
        onClose={close}
        patientId={patientId}
      />
      <VisitNotePanel
        open={panel === "note"}
        onClose={close}
        patientId={patientId}
      />
      <ClinicalFormsPanel open={panel === "forms"} onClose={close} />
      <RecordVitalsModal
        open={panel === "vitals"}
        onOpenChange={(o) => !o && close()}
        patientId={patientId}
      />
    </>
  );
}
