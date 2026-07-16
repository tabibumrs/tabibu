import React, { useRef, useEffect, useState } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { BottomSheet, type BottomSheetMethods } from "@/components/ui/bottom-sheet";
import { DynamicForm, type FormValues } from "@/components/ui/dynamic-form";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Avatar } from "@/components/ui/avatar";
import { VITALS_FIELDS, MOVE_TO_OPTIONS } from "@/lib/forms/vitals";
import { useClinicalStore } from "@/store/clinical-store";
import { useQueueStore, type Stage } from "@/store/queue-store";
import { usePatientsStore } from "@/store/patients-store";
import { fullName } from "@/lib/format";

interface RecordVitalsModalProps {
  open: boolean;
  onClose: () => void;
  patientId?: string;
  queueEntryId?: string;
  showMoveTo?: boolean;
}

export function RecordVitalsModal({
  open,
  onClose,
  patientId,
  queueEntryId,
  showMoveTo,
}: RecordVitalsModalProps) {
  const ref = useRef<BottomSheetMethods>(null);
  const recordVitals = useClinicalStore((s) => s.recordVitals);
  const attachVitals = useQueueStore((s) => s.attachVitals);
  const patient = usePatientsStore((s) => s.patients.find((p) => p.id === patientId));

  const [values, setValues] = useState<FormValues>({});
  const [moveTo, setMoveTo] = useState<Stage>("ready_for_consult");

  useEffect(() => {
    if (open) {
      ref.current?.present();
    } else {
      ref.current?.dismiss();
    }
  }, [open]);

  function close() {
    setValues({});
    setMoveTo("ready_for_consult");
    onClose();
  }

  function save() {
    if (!patientId) return;
    recordVitals(patientId, values);
    if (queueEntryId) {
      attachVitals(queueEntryId, values, showMoveTo ? moveTo : undefined);
    }
    close();
  }

  return (
    <BottomSheet
      ref={ref}
      snapPoints={["90%"]}
      onDismiss={close}
      header={
        <View className="flex-row items-center gap-3 border-b border-border px-5 py-4">
          <Avatar given={patient?.givenName} family={patient?.familyName} size={40} />
          <View className="flex-1">
            <Text className="text-base font-bold text-foreground">Record Vitals</Text>
            <Text className="text-sm text-muted-foreground">
              {patient ? fullName(patient.givenName, patient.familyName) : "Patient"}
              {patient ? ` · ${patient.mrn}` : ""}
            </Text>
          </View>
          <Pressable
            onPress={close}
            hitSlop={8}
            className="h-9 w-9 items-center justify-center rounded-full border border-border bg-card"
          >
            <IconSymbol name="xmark" size={15} color="#71717a" />
          </Pressable>
        </View>
      }
      footer={
        <View className="flex-row justify-end gap-3 border-t border-border bg-card px-5 py-3">
          <Button
            variant="ghost"
            size="sm"
            onPress={close}
            className="h-10 min-h-0 rounded-full px-5"
            textClassName="text-sm"
          >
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
      }
    >
      <ScrollView
        contentContainerStyle={{ padding: 20, gap: 16 }}
        keyboardShouldPersistTaps="handled"
      >
        <DynamicForm
          fields={VITALS_FIELDS}
          values={values}
          onChange={(key, value) => setValues((v) => ({ ...v, [key]: value }))}
        />

        {showMoveTo ? (
          <View className="gap-1.5">
            <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Move to
            </Text>
            <Select
              options={MOVE_TO_OPTIONS}
              value={moveTo}
              onValueChange={(v) => setMoveTo(v as Stage)}
              className="h-12 rounded-xl"
            />
          </View>
        ) : null}
      </ScrollView>
    </BottomSheet>
  );
}
