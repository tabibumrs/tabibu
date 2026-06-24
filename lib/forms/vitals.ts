/**
 * Vitals capture form — a CONFIG fed to <DynamicForm> (design.md §6). Fields
 * echo the schema `vitals` columns; the same engine renders this, registration,
 * and order parameters. Add or reorder a vital here, not in component code.
 */
import type { FieldConfig } from "@/components/ui/dynamic-form";

export const VITALS_FIELDS: FieldConfig[] = [
  { key: "bp", label: "Blood Pressure", type: "text", placeholder: "120/80", unit: "mmHg", half: true },
  { key: "hr", label: "Heart Rate", type: "number", placeholder: "72", unit: "bpm", half: true },
  { key: "temp", label: "Temperature", type: "number", placeholder: "37.0", unit: "°C", half: true },
  { key: "rr", label: "Respiratory Rate", type: "number", placeholder: "16", unit: "/min", half: true },
  { key: "spo2", label: "SpO₂", type: "number", placeholder: "98", unit: "%", half: true },
  { key: "painScore", label: "Pain Score", type: "number", placeholder: "0–10", half: true },
  { key: "weight", label: "Weight", type: "number", placeholder: "70", unit: "kg", half: true },
  { key: "height", label: "Height", type: "number", placeholder: "170", unit: "cm", half: true },
];

/** The queue destinations offered after recording triage vitals. */
export const MOVE_TO_OPTIONS = [
  { label: "Send to consultation", value: "ready_for_consult" },
  { label: "Keep in triage", value: "triage" },
  { label: "Return to waiting", value: "waiting" },
];
