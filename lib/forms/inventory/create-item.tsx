import { useMemo } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { registerForm } from "@/lib/forms/registry";
import { toast } from "@/components/ui/toast";
import { useReferenceStore } from "@/store/reference-store";
import { useInventoryStore } from "@/store/inventory-store";
import { searchDrugs } from "@/lib/forms/inventory/drug-search";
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
  /** "link" (search an existing Drug, today's only path) vs "new" (create
   * one in the same request via CreateInventoryItemRequest.drug) — only
   * read/shown when category === "drug". */
  drug_mode: string;
  drug_id: string;
  drug_name: string;
  drug_concept_id: string;
  drug_generic_name: string;
  drug_strength: string;
  drug_dosage_form: string;
  drug_therapeutic_class: string;
  drug_schedule_class: string;
  drug_is_controlled: boolean;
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

    // Only "drug" category items get the drug-catalog fields this pass. A
    // "linked concept" field for supply/equipment items would need a concept
    // search resolving to the numeric concepts.id PK (not the uuid every
    // existing concept-search helper in this codebase resolves to, used for
    // *_concept_uuid string fields elsewhere) — no such helper exists yet,
    // so it's left out rather than submitting a mismatched value.
    const drugFields: FieldConfig[] =
      draft.category !== "drug"
        ? []
        : [
            {
              key: "drug_mode",
              label: "Drug",
              type: "toggle-group",
              half: false,
              options: [
                { label: "Link existing", value: "link" },
                { label: "Create new", value: "new" },
              ],
            },
            ...(draft.drug_mode === "new"
              ? [
                  {
                    key: "drug_generic_name",
                    label: "Generic name",
                    half: false,
                  } as FieldConfig,
                  {
                    key: "drug_concept_id",
                    label: "Concept ID",
                    type: "number",
                    half: false,
                  } as FieldConfig,
                  {
                    key: "drug_strength",
                    label: "Strength",
                    half: false,
                    placeholder: "e.g. 500mg",
                  } as FieldConfig,
                  {
                    key: "drug_dosage_form",
                    label: "Dosage form",
                    half: false,
                    placeholder: "e.g. tablet, syrup",
                  } as FieldConfig,
                  {
                    key: "drug_therapeutic_class",
                    label: "Therapeutic class",
                    half: false,
                    placeholder: "e.g. Analgesic",
                  } as FieldConfig,
                  {
                    key: "drug_schedule_class",
                    label: "Schedule class",
                    half: false,
                    placeholder: "e.g. Schedule II",
                  } as FieldConfig,
                  {
                    key: "drug_is_controlled",
                    label: "Controlled substance",
                    type: "boolean",
                  } as FieldConfig,
                ]
              : [
                  {
                    key: "drug_id",
                    label: "Linked drug",
                    type: "async-select",
                    half: false,
                    placeholder: "Search drugs…",
                    onSearch: searchDrugs,
                    selectedLabel: draft.drug_name,
                    onSelect: (value, label) =>
                      setDraft({ ...draft, drug_id: value, drug_name: label }),
                  } as FieldConfig,
                ]),
          ];

    return [
      ...base,
      ...drugFields,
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
  if (draft.category === "drug") {
    if (draft.drug_mode === "new") {
      if (!draft.drug_generic_name.trim() || !draft.drug_concept_id) {
        return "Enter the new drug's generic name and concept ID, or switch to linking an existing one.";
      }
    } else if (!draft.drug_id) {
      return "Search for and select a drug, or switch to creating a new one.";
    }
  }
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
      drug_mode: "link",
      drug_id: "",
      drug_name: "",
      drug_concept_id: "",
      drug_generic_name: "",
      drug_strength: "",
      drug_dosage_form: "",
      drug_therapeutic_class: "",
      drug_schedule_class: "",
      drug_is_controlled: false,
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
        const isDrug = draft.category === "drug";
        const isNewDrug = isDrug && draft.drug_mode === "new";
        const body: CreateInventoryItemRequest = {
          item_name: draft.item_name.trim(),
          item_code: draft.item_code.trim(),
          department_id: Number(draft.department_id),
          category: draft.category,
          unit_of_measure: draft.unit_of_measure.trim() || undefined,
          reorder_level: Number(draft.reorder_level),
          drug_id:
            isDrug && !isNewDrug ? draft.drug_id || undefined : undefined,
          drug: isNewDrug
            ? {
                concept_id: Number(draft.drug_concept_id),
                generic_name: draft.drug_generic_name.trim(),
                strength: draft.drug_strength.trim() || undefined,
                dosage_form: draft.drug_dosage_form.trim() || undefined,
                therapeutic_class:
                  draft.drug_therapeutic_class.trim() || undefined,
                schedule_class: draft.drug_schedule_class.trim() || undefined,
                is_controlled: draft.drug_is_controlled,
              }
            : undefined,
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
