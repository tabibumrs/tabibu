import { useMemo } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { registerForm } from "@/lib/forms/registry";
import { toast } from "@/components/ui/toast";
import { useReferenceStore } from "@/store/reference-store";
import { useInventoryStore } from "@/store/inventory-store";
import { searchDrugs } from "@/lib/forms/orders/drug-search";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { FormDefinition, FormDraft } from "@/types/forms";
import type { CreateInventoryItemRequest } from "@/types/inventory";

const CATEGORY_OPTIONS = [
  { label: "Drug", value: "drug" },
  { label: "Supply", value: "supply" },
  { label: "Equipment", value: "equipment" },
];

interface CreateItemValues extends FormValues {
  item_name: string;
  item_code: string;
  department_id: string;
  category: string;
  unit_of_measure: string;
  reorder_level: string;
  drug_id: string;
  drug_name: string;
  initial_quantity: string;
  initial_batch_number: string;
  initial_expiry_date: Date | undefined;
}

interface CreateItemDraft extends FormDraft, CreateItemValues {}

function Fields({
  draft,
  setDraft,
}: {
  draft: CreateItemDraft;
  setDraft: (next: CreateItemDraft) => void;
}) {
  const departments = useReferenceStore((s) => s.departments);

  const fields: FieldConfig[] = useMemo(() => {
    const base: FieldConfig[] = [
      { key: "item_name", label: "Item name", half: false },
      {
        key: "item_code",
        label: "Item code",
        half: false,
        placeholder: "Unique",
      },
      {
        key: "department_id",
        label: "Department",
        type: "select",
        half: false,
        placeholder: "Select…",
        options: departments.map((d) => ({
          label: d.name,
          value: String(d.id),
        })),
      },
      {
        key: "category",
        label: "Category",
        type: "select",
        half: false,
        placeholder: "Select…",
        options: CATEGORY_OPTIONS,
      },
      {
        key: "unit_of_measure",
        label: "Unit of measure",
        half: false,
        placeholder: "e.g. tablet, box",
      },
      // Required — a stock ledger should never lack a low-stock threshold
      // (see types/inventory.ts's own doc note on this field).
      {
        key: "reorder_level",
        label: "Reorder level",
        type: "number",
        min: 0,
        half: false,
      },
    ];

    // Only "drug" category items get a linked-catalog field this pass —
    // drug_id resolves via searchDrugs to the same uuid inventory_items.
    // drug_id expects. A "linked concept" field for supply/equipment items
    // would need a concept search resolving to the numeric concepts.id PK
    // (not the uuid every existing concept-search helper in this codebase
    // resolves to, used for *_concept_uuid string fields elsewhere) — no
    // such helper exists yet, so it's left out rather than submitting a
    // mismatched value.
    const drugLinkField: FieldConfig | null =
      draft.category === "drug"
        ? {
            key: "drug_id",
            label: "Linked drug",
            type: "async-select",
            half: false,
            placeholder: "Search drugs…",
            onSearch: searchDrugs,
            selectedLabel: draft.drug_name,
            onSelect: (value, label) =>
              setDraft({ ...draft, drug_id: value, drug_name: label }),
          }
        : null;

    return [
      ...base,
      ...(drugLinkField ? [drugLinkField] : []),
      {
        key: "initial_quantity",
        label: "Initial stock (optional)",
        type: "number",
        min: 0,
        half: false,
      },
      {
        key: "initial_batch_number",
        label: "Batch number",
        half: false,
        placeholder: 'Defaults to "INITIAL"',
        disabled: !draft.initial_quantity,
      },
      {
        key: "initial_expiry_date",
        label: "Expiry date",
        type: "date",
        half: false,
        disabled: !draft.initial_quantity,
      },
    ];
  }, [departments, draft, setDraft]);

  return (
    <FormBody
      fields={fields}
      values={draft}
      onFieldChange={(key, value) => setDraft({ ...draft, [key]: value })}
    />
  );
}

function validate(draft: CreateItemDraft): string | null {
  if (!draft.item_name.trim() || !draft.item_code.trim()) {
    return "Item name and item code are required.";
  }
  if (!draft.department_id) return "Select a department.";
  if (!draft.category) return "Select a category.";
  const reorder = Number(draft.reorder_level);
  if (!reorder || reorder <= 0)
    return "Reorder level must be greater than zero.";
  return null;
}

const createItemForm: FormDefinition<CreateItemDraft> = {
  id: "inventory.create-item",
  version: 1,
  label: "New Inventory Item",
  presentation: "sheet",
  initialDraft: () =>
    ({
      step: 0,
      savedStep: -1,
      item_name: "",
      item_code: "",
      department_id: "",
      category: "supply",
      unit_of_measure: "",
      reorder_level: "",
      drug_id: "",
      drug_name: "",
      initial_quantity: "",
      initial_batch_number: "",
      initial_expiry_date: undefined,
    }) as CreateItemDraft,
  steps: [
    {
      id: "fields",
      label: "New Inventory Item",
      Fields,
      validate,
      save: async (draft) => {
        const body: CreateInventoryItemRequest = {
          item_name: draft.item_name.trim(),
          item_code: draft.item_code.trim(),
          department_id: Number(draft.department_id),
          category: draft.category,
          unit_of_measure: draft.unit_of_measure.trim() || undefined,
          reorder_level: Number(draft.reorder_level),
          drug_id:
            draft.category === "drug" ? draft.drug_id || undefined : undefined,
          initial_quantity: draft.initial_quantity
            ? Number(draft.initial_quantity)
            : undefined,
          initial_batch_number: draft.initial_batch_number.trim() || undefined,
          initial_expiry_date: draft.initial_expiry_date
            ? draft.initial_expiry_date.toISOString().slice(0, 10)
            : undefined,
        };
        const res = await useInventoryStore
          .getState()
          .createInventoryItem(body);
        if (!res.ok) {
          toast.error("Couldn't create the item", {
            description: res.error,
            duration: 8000,
          });
          return { ok: false, draft, error: res.error };
        }
        return { ok: true, draft };
      },
    },
  ],
};

registerForm(createItemForm);
