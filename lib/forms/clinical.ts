/**
 * Visit note + clinical form templates — all rendered by <DynamicForm>
 * (design.md §6). A "clinical form" is just a named field config; the same
 * engine renders SOAP, Covid-19, mental-health, etc. (schema
 * `clinical_document_templates`). Add a template here, not a new screen.
 */
import type { FieldConfig } from "@/components/ui/dynamic-form";

export const VISIT_NOTE_FIELDS: FieldConfig[] = [
  { key: "date", label: "Visit date", type: "date", placeholder: "YYYY-MM-DD" },
  { key: "primaryDx", label: "Primary diagnosis", type: "text", placeholder: "Search a primary diagnosis" },
  { key: "secondaryDx", label: "Secondary diagnosis", type: "text", placeholder: "Search a secondary diagnosis" },
  { key: "note", label: "Note", type: "textarea", placeholder: "Write any notes here" },
];

export interface ClinicalFormTemplate {
  id: string;
  name: string;
  fields: FieldConfig[];
}

export const CLINICAL_FORMS: ClinicalFormTemplate[] = [
  {
    id: "soap",
    name: "SOAP Note",
    fields: [
      { key: "s", label: "Subjective", type: "textarea", placeholder: "Patient-reported symptoms" },
      { key: "o", label: "Objective", type: "textarea", placeholder: "Exam findings" },
      { key: "a", label: "Assessment", type: "textarea", placeholder: "Clinical impression" },
      { key: "p", label: "Plan", type: "textarea", placeholder: "Management plan" },
    ],
  },
  {
    id: "covid",
    name: "Covid 19",
    fields: [
      { key: "exposure", label: "Known exposure", type: "toggle-group", options: [{ label: "Yes", value: "yes" }, { label: "No", value: "no" }] },
      { key: "symptoms", label: "Symptoms", type: "textarea", placeholder: "Cough, fever, …" },
      { key: "result", label: "Test result", type: "select", options: [{ label: "Positive", value: "pos" }, { label: "Negative", value: "neg" }, { label: "Pending", value: "pending" }] },
    ],
  },
  {
    id: "mental",
    name: "Mental Health Assessment",
    fields: [
      { key: "mood", label: "Mood", type: "text", placeholder: "e.g. Low" },
      { key: "phq9", label: "PHQ-9 score", type: "number", placeholder: "0–27", half: true },
      { key: "risk", label: "Risk", type: "select", half: true, options: [{ label: "Low", value: "low" }, { label: "Moderate", value: "moderate" }, { label: "High", value: "high" }] },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
  {
    id: "lab-results",
    name: "Laboratory Test Results",
    fields: [
      { key: "test", label: "Test", type: "text", half: true },
      { key: "value", label: "Value", type: "text", half: true },
      { key: "interpretation", label: "Interpretation", type: "select", options: [{ label: "Normal", value: "normal" }, { label: "Abnormal", value: "abnormal" }, { label: "Critical", value: "critical" }] },
    ],
  },
  {
    id: "ward-admission",
    name: "Ward Admission",
    fields: [
      { key: "ward", label: "Ward", type: "text" },
      { key: "reason", label: "Reason for admission", type: "textarea" },
    ],
  },
];
