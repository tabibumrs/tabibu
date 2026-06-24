import React, { useState } from "react";
import { View, Text, Modal, Pressable, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { DynamicForm, type FormValues } from "@/components/ui/dynamic-form";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Avatar } from "./avatar";
import { VITALS_FIELDS, MOVE_TO_OPTIONS } from "@/lib/forms/vitals";
import { useClinicStore, type Stage } from "@/store/clinic-store";
import { fullName } from "@/lib/format";

/**
 * Record-vitals sheet — hosts the vitals <DynamicForm> (design.md §6). When
 * launched from triage with a queue entry it also offers a "move to" step, so
 * the nurse can capture vitals and route the patient in one action.
 */
interface RecordVitalsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId?: string;
  /** When set, the saved vitals attach to this queue entry and move it. */
  queueEntryId?: string;
  /** Show the "move to queue" select (triage flow). */
  showMoveTo?: boolean;
}

export function RecordVitalsModal({
  open,
  onOpenChange,
  patientId,
  queueEntryId,
  showMoveTo,
}: RecordVitalsModalProps) {
  const insets = useSafeAreaInsets();
  const recordVitals = useClinicStore((s) => s.recordVitals);
  const patient = useClinicStore((s) => s.patients.find((p) => p.id === patientId));

  const [values, setValues] = useState<FormValues>({});
  const [moveTo, setMoveTo] = useState<Stage>("ready_for_consult");

  function close() {
    onOpenChange(false);
    setValues({});
    setMoveTo("ready_for_consult");
  }

  function save() {
    if (!patientId) return;
    recordVitals(patientId, values, queueEntryId ? { queueEntryId, moveTo: showMoveTo ? moveTo : undefined } : undefined);
    close();
  }

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
      <View className="flex-1 justify-end bg-black/40">
        <Pressable className="flex-1" onPress={close} />
        <View
          className="overflow-hidden rounded-t-3xl border-t border-border bg-background"
          style={{ maxHeight: "88%", paddingBottom: insets.bottom }}
        >
          {/* Header */}
          <View className="flex-row items-center gap-3 border-b border-border px-5 py-4">
            <Avatar given={patient?.givenName} family={patient?.familyName} size={40} />
            <View className="flex-1">
              <Text className="text-base font-bold text-foreground">Record Vitals</Text>
              <Text className="text-sm text-muted-foreground">
                {patient ? fullName(patient.givenName, patient.familyName) : "Patient"}
                {patient ? ` · ${patient.mrn}` : ""}
              </Text>
            </View>
            <Pressable onPress={close} hitSlop={8} className="h-9 w-9 items-center justify-center rounded-full border border-border bg-card">
              <IconSymbol name="xmark" size={15} color="#71717a" />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
            <DynamicForm
              fields={VITALS_FIELDS}
              values={values}
              onChange={(key, value) => setValues((v) => ({ ...v, [key]: value }))}
            />

            {showMoveTo ? (
              <View className="gap-1.5">
                <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Move to</Text>
                <Select
                  options={MOVE_TO_OPTIONS}
                  value={moveTo}
                  onValueChange={(v) => setMoveTo(v as Stage)}
                  className="h-12 rounded-xl"
                />
              </View>
            ) : null}
          </ScrollView>

          {/* Footer */}
          <View className="flex-row justify-end gap-3 border-t border-border bg-card px-5 py-3">
            <Button variant="ghost" size="sm" onPress={close} className="h-10 min-h-0 rounded-full px-5" textClassName="text-sm">
              Cancel
            </Button>
            <Button
              size="sm"
              onPress={save}
              className="h-10 min-h-0 rounded-full px-6"
              textClassName="text-sm"
              icon={<IconSymbol name="heart.text.square" size={16} color="#ffffff" />}
            >
              Save vitals
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}
