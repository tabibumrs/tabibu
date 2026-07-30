import React, { useMemo, useState } from "react";
import { View, Text, TextInput, Pressable } from "react-native";
import { WorkspacePanel } from "./workspace-panel";
import { DynamicForm, type FormValues } from "@/components/ui/dynamic-form";
import { Button } from "@/components/ui/button";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { CLINICAL_FORMS, type ClinicalFormTemplate } from "@/lib/forms/clinical";

interface ClinicalFormsPanelProps {
  open: boolean;
  onClose: () => void;
}

export function ClinicalFormsPanel({ open, onClose }: ClinicalFormsPanelProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<ClinicalFormTemplate | null>(null);
  const [values, setValues] = useState<FormValues>({});

  const filtered = useMemo(
    () => CLINICAL_FORMS.filter((f) => f.name.toLowerCase().includes(query.toLowerCase())),
    [query],
  );

  function close() {
    setSelected(null);
    setValues({});
    setQuery("");
    onClose();
  }

  return (
    <WorkspacePanel
      open={open}
      onClose={close}
      title={selected?.name ?? "Clinical forms"}
      footer={
        selected ? (
          <View className="flex-row items-center justify-between gap-3 px-4 py-3">
            <Button
              variant="ghost"
              size="sm"
              onPress={() => setSelected(null)}
              className="h-10 min-h-0 rounded-full px-4"
              textClassName="text-sm"
            >
              Back
            </Button>
            <Button
              size="sm"
              onPress={close}
              className="h-10 min-h-0 rounded-full px-6"
              textClassName="text-sm"
            >
              Save and close
            </Button>
          </View>
        ) : undefined
      }
    >
      {selected ? (
        <DynamicForm
          fields={selected.fields}
          values={values}
          onChange={(k, v) => setValues((s) => ({ ...s, [k]: v }))}
        />
      ) : (
        <>
          <View className="flex-row items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 border-continuous">
            <IconSymbol name="magnifyingglass" size={15} color="#9ca3af" />
            <TextInput
              className="flex-1 text-base text-foreground"
              placeholder="Search this list"
              placeholderTextColor="#9ca3af"
              value={query}
              onChangeText={setQuery}
            />
          </View>

          <View className="overflow-hidden rounded-xl border border-border border-continuous">
            {filtered.map((form) => (
              <Pressable
                key={form.id}
                onPress={() => { setSelected(form); setValues({}); }}
                className="flex-row items-center justify-between border-b border-border px-3.5 py-3 active:bg-accent"
              >
                <Text className="text-sm font-medium text-primary">{form.name}</Text>
                <Text className="text-xs text-muted-foreground">Never</Text>
              </Pressable>
            ))}
            {filtered.length === 0 ? (
              <View className="px-3.5 py-4">
                <Text className="text-sm text-muted-foreground">No forms match.</Text>
              </View>
            ) : null}
          </View>
        </>
      )}
    </WorkspacePanel>
  );
}
