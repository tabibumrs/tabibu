import React from "react";
import { View, Text, TextInput, Pressable } from "react-native";
import { Select } from "@/components/ui/select";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { cn } from "@/lib/utils";

/**
 * DynamicForm — one config-driven form engine (design.md §6). Renders a form
 * from a field config array that mirrors the schema's `*_attribute_type` rows
 * (`datatype` → field `type`). The SAME engine renders Vitals, registration
 * sections, order parameters, etc. Adding a form is CONFIG, not a new component.
 *
 * `type` maps to attr_datatype_enum: text→text/textarea, numeric→number,
 * coded→select/segmented, boolean→segmented(Yes/No), date→text(date).
 */
export type FieldType = "text" | "number" | "textarea" | "select" | "segmented" | "date";

export interface FieldConfig {
  key: string;
  label: string;
  type: FieldType;
  placeholder?: string;
  options?: { label: string; value: string }[];
  required?: boolean;
  /** Suffix unit shown inside numeric/text fields, e.g. "mmHg". */
  unit?: string;
  /** Render at half width (two per row on md+). */
  half?: boolean;
}

export type FormValues = Record<string, string>;

interface DynamicFormProps {
  fields: FieldConfig[];
  values: FormValues;
  onChange: (key: string, value: string) => void;
}

function Label({ field }: { field: FieldConfig }) {
  return (
    <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
      {field.label}
      {field.required ? <Text className="text-danger"> *</Text> : null}
    </Text>
  );
}

function FieldControl({
  field,
  value,
  onChange,
}: {
  field: FieldConfig;
  value: string;
  onChange: (v: string) => void;
}) {
  if (field.type === "select") {
    return (
      <Select
        options={field.options ?? []}
        value={value}
        onValueChange={onChange}
        placeholder={field.placeholder ?? "Select…"}
        className="h-12 rounded-xl"
      />
    );
  }

  if (field.type === "segmented") {
    return (
      <View className="flex-row flex-wrap gap-2">
        {(field.options ?? []).map((o) => {
          const active = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              className={cn(
                "rounded-full border px-4 py-2",
                active ? "border-primary bg-primary" : "border-border bg-card",
              )}
            >
              <Text className={cn("text-sm font-semibold", active ? "text-primary-foreground" : "text-foreground")}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  }

  const multiline = field.type === "textarea";
  return (
    <View className="flex-row items-center rounded-xl border border-border bg-card px-3.5">
      <TextInput
        className="flex-1 py-3 text-base text-foreground"
        style={multiline ? { minHeight: 96, textAlignVertical: "top" } : undefined}
        value={value}
        onChangeText={onChange}
        placeholder={field.placeholder}
        placeholderTextColor="#9ca3af"
        multiline={multiline}
        keyboardType={field.type === "number" ? "numbers-and-punctuation" : "default"}
      />
      {field.unit ? <Text className="pl-2 text-sm text-muted-foreground">{field.unit}</Text> : null}
    </View>
  );
}

export function DynamicForm({ fields, values, onChange }: DynamicFormProps) {
  const { md } = useBreakpoint();

  return (
    <View className="flex-row flex-wrap" style={{ gap: 12 }}>
      {fields.map((field) => (
        <View
          key={field.key}
          className="gap-1.5"
          style={{ width: field.half && md ? "48%" : "100%" }}
        >
          <Label field={field} />
          <FieldControl
            field={field}
            value={values[field.key] ?? ""}
            onChange={(v) => onChange(field.key, v)}
          />
        </View>
      ))}
    </View>
  );
}
