import { useMemo } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { registerForm } from "@/lib/forms/registry";
import { toast } from "@/components/ui/toast";
import { useReferenceStore } from "@/store/reference-store";
import { useInventoryStore } from "@/store/inventory-store";
import { searchInventoryItems } from "./inventory-item-search";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { FormDefinition, FormDraft } from "@/types/forms";
import type { CreateOrderableRequest } from "@/types/inventory";

interface CreateOrderableValues extends FormValues {
  code: string;
  department_id: string;
  concept_id: string;
  price: string;
  quantity: string;
  is_panel: boolean;
  inventory_item_id: string;
  inventory_item_name: string;
}

interface CreateOrderableDraft extends FormDraft, CreateOrderableValues {}

function Fields({
  draft,
  setDraft,
}: {
  draft: CreateOrderableDraft;
  setDraft: (next: CreateOrderableDraft) => void;
}) {
  const departments = useReferenceStore((s) => s.departments);

  const fields: FieldConfig[] = useMemo(
    () => [
      { key: "code", label: "Code (unique)", half: false },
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
      { key: "concept_id", label: "Concept ID", type: "number", half: false },
      { key: "price", label: "Price", type: "number", half: false },
      {
        key: "quantity",
        label: "Quantity (optional)",
        type: "number",
        half: false,
      },
      {
        key: "is_panel",
        label: "Panel (bundle of other orderables)",
        type: "boolean",
        half: false,
      },
      {
        key: "inventory_item_id",
        label: "Linked equipment/item (optional)",
        type: "async-select",
        half: false,
        placeholder: "Search inventory items…",
        description:
          "Link this service to the equipment/item it depends on (e.g. an MRI scan linked to the MRI machine) — catalog link only, no availability tracking.",
        onSearch: searchInventoryItems,
        selectedLabel: draft.inventory_item_name,
        onSelect: (value, label) =>
          setDraft({
            ...draft,
            inventory_item_id: value,
            inventory_item_name: label,
          }),
      },
    ],
    [departments, draft, setDraft],
  );

  return (
    <FormBody
      fields={fields}
      values={draft}
      onFieldChange={(key, value) => setDraft({ ...draft, [key]: value })}
    />
  );
}

function validate(draft: CreateOrderableDraft): string | null {
  if (!draft.code.trim()) return "Code is required.";
  if (!draft.department_id) return "Select a department.";
  if (!draft.concept_id) return "Concept ID is required.";
  const price = Number(draft.price);
  if (!price || price <= 0) return "Price must be greater than zero.";
  return null;
}

const createOrderableForm: FormDefinition<CreateOrderableDraft> = {
  id: "inventory.create-orderable",
  version: 1,
  label: "New Orderable",
  presentation: "sheet",
  initialDraft: () =>
    ({
      step: 0,
      savedStep: -1,
      code: "",
      department_id: "",
      concept_id: "",
      price: "",
      quantity: "",
      is_panel: false,
      inventory_item_id: "",
      inventory_item_name: "",
    }) as CreateOrderableDraft,
  steps: [
    {
      id: "fields",
      label: "New Orderable",
      Fields,
      validate,
      save: async (draft) => {
        const body: CreateOrderableRequest = {
          code: draft.code.trim(),
          department_id: Number(draft.department_id),
          concept_id: Number(draft.concept_id),
          price: Number(draft.price),
          quantity: draft.quantity ? Number(draft.quantity) : undefined,
          is_panel: draft.is_panel,
          inventory_item_id: draft.inventory_item_id || undefined,
        };
        const res = await useInventoryStore.getState().createOrderable(body);
        if (!res.ok) {
          toast.error("Couldn't create the orderable", {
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

registerForm(createOrderableForm);
