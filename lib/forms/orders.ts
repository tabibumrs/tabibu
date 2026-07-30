/**
 * Order placement configs — fed to <DynamicForm> inside the Order Basket
 * (design.md §6 OrderPanel). One config shape; the option set is the only
 * difference between a lab order and a drug order, mirroring the schema's
 * generic `orders` spine + `orderables` catalog.
 */
import type { FieldConfig } from "@/components/ui/dynamic-form";
import type { OrderKind } from "@/store/orders-store";

export const LAB_TESTS = [
  "Complete blood count",
  "Basic metabolic panel",
  "Urinalysis",
  "Malaria smear",
  "Liver function tests",
  "Lipid panel",
  "HbA1c",
];

export const DRUGS = [
  "Amoxicillin 500mg — 1 cap TDS",
  "Paracetamol 1g — 1 tab QDS",
  "Ibuprofen 400mg — 1 tab TDS",
  "Metformin 500mg — 1 tab BD",
  "Omeprazole 20mg — 1 cap OD",
];

const PRIORITY_FIELD: FieldConfig = {
  key: "priority",
  label: "Urgency",
  type: "toggle-group",
  options: [
    { label: "Routine", value: "not_urgent" },
    { label: "Urgent", value: "urgent" },
    { label: "Emergency", value: "emergency" },
  ],
};

export function orderFields(kind: OrderKind): FieldConfig[] {
  const items = kind === "drug" ? DRUGS : LAB_TESTS;
  return [
    {
      key: "name",
      label: kind === "drug" ? "Drug" : "Test",
      type: "select",
      required: true,
      placeholder: "Choose…",
      options: items.map((i) => ({ label: i, value: i })),
    },
    PRIORITY_FIELD,
    { key: "instructions", label: "Instructions", type: "textarea", placeholder: "Optional instructions" },
  ];
}
