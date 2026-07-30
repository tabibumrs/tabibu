import React, { useState } from "react";
import { View } from "react-native";
import { WorkspacePanel } from "./workspace-panel";
import { DynamicForm, type FormValues } from "@/components/ui/dynamic-form";
import { Button } from "@/components/ui/button";
import { VISIT_NOTE_FIELDS } from "@/lib/forms/clinical";
import { useClinicalStore } from "@/store/clinical-store";

interface VisitNotePanelProps {
  open: boolean;
  onClose: () => void;
  patientId: string;
}

export function VisitNotePanel({
  open,
  onClose,
  patientId,
}: VisitNotePanelProps) {
  const addVisitNote = useClinicalStore((s) => s.addVisitNote);
  const [values, setValues] = useState<FormValues>({});

  function close() {
    setValues({});
    onClose();
  }

  function signAndClose() {
    // "date" is a real DatePicker now (DynamicForm infers/renders it from
    // the "date" field type), so values.date is a Date instance, not a
    // string — matches the same YYYY-MM-DD format as the no-value fallback.
    const date =
      values.date instanceof Date
        ? values.date.toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10);
    addVisitNote(patientId, {
      date,
      primaryDx: values.primaryDx ? String(values.primaryDx) : undefined,
      secondaryDx: values.secondaryDx ? String(values.secondaryDx) : undefined,
      note: values.note ? String(values.note) : undefined,
    });
    close();
  }

  return (
    <WorkspacePanel
      open={open}
      onClose={close}
      title="Visit Note"
      footer={
        <View className="flex-row items-center justify-end gap-3 px-4 py-3">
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
            onPress={signAndClose}
            className="h-10 min-h-0 rounded-full px-6"
            textClassName="text-sm"
          >
            Sign and close
          </Button>
        </View>
      }
    >
      <DynamicForm
        fields={VISIT_NOTE_FIELDS}
        values={values}
        onChange={(k, v) => setValues((s) => ({ ...s, [k]: v }))}
      />
    </WorkspacePanel>
  );
}
