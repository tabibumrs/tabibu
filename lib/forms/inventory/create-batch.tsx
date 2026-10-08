import { useMemo } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { registerForm } from "@/lib/forms/registry";
import { toast } from "@/components/ui/toast";
import { useInventoryStore } from "@/store/inventory-store";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { FormDefinition, FormDraft } from "@/types/forms";

interface CreateBatchValues extends FormValues {
  batch_number: string;
  quantity: string;
  expiry_date: Date | undefined;
}

interface CreateBatchDraft extends FormDraft, CreateBatchValues {}

function Fields({
  draft,
  setDraft,
}: {
  draft: CreateBatchDraft;
  setDraft: (next: CreateBatchDraft) => void;
}) {
  const fields: FieldConfig[] = useMemo(
    () => [
      { key: "batch_number", label: "Batch number", half: false },
      {
        key: "quantity",
        label: "Quantity received",
        type: "number",
        half: false,
      },
      { key: "expiry_date", label: "Expiry date", type: "date", half: false },
    ],
    [],
  );

  return (
    <FormBody
      fields={fields}
      values={draft}
      onFieldChange={(key, value) => setDraft({ ...draft, [key]: value })}
    />
  );
}

function validate(draft: CreateBatchDraft): string | null {
  if (!draft.batch_number.trim()) return "Batch number is required.";
  const quantity = Number(draft.quantity);
  if (!quantity || quantity <= 0) return "Quantity must be greater than zero.";
  return null;
}

const createBatchForm: FormDefinition<CreateBatchDraft> = {
  id: "inventory.create-batch",
  version: 1,
  label: "Receive Stock",
  presentation: "sheet",
  initialDraft: () =>
    ({
      step: 0,
      savedStep: -1,
      batch_number: "",
      quantity: "",
      expiry_date: undefined,
    }) as CreateBatchDraft,
  steps: [
    {
      id: "fields",
      label: "Receive Stock",
      Fields,
      validate,
      save: async (draft, _setDraft, context) => {
        const itemId = context.inventoryItemId;
        if (!itemId) {
          return {
            ok: false,
            draft,
            error: "Item not found — go back and try again.",
          };
        }
        const res = await useInventoryStore.getState().createBatch(itemId, {
          inventory_item_id: itemId,
          batch_number: draft.batch_number.trim(),
          quantity: Number(draft.quantity),
          expiry_date: draft.expiry_date
            ? draft.expiry_date.toISOString().slice(0, 10)
            : undefined,
        });
        if (!res.ok) {
          toast.error("Couldn't receive stock", {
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

registerForm(createBatchForm);
