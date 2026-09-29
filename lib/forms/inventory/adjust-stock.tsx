import { useMemo } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { registerForm } from "@/lib/forms/registry";
import { toast } from "@/components/ui/toast";
import { useInventoryStore } from "@/store/inventory-store";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { FormDefinition, FormDraft } from "@/types/forms";

interface AdjustStockValues extends FormValues {
  delta: string;
  reason: string;
}

interface AdjustStockDraft extends FormDraft, AdjustStockValues {}

function Fields({
  draft,
  setDraft,
}: {
  draft: AdjustStockDraft;
  setDraft: (next: AdjustStockDraft) => void;
}) {
  const fields: FieldConfig[] = useMemo(
    () => [
      {
        key: "delta",
        label: "Adjustment",
        type: "number",
        half: false,
        placeholder: "Positive to add, negative to remove",
        description: "e.g. -5 for breakage, +10 for a physical count correction",
      },
      {
        key: "reason",
        label: "Reason",
        type: "textarea",
        placeholder: "Required — e.g. breakage, expiry write-off, count reconciliation",
      },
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

function validate(draft: AdjustStockDraft): string | null {
  const delta = Number(draft.delta);
  if (!delta) return "Enter a non-zero adjustment.";
  if (!draft.reason.trim()) return "A reason is required for every stock adjustment.";
  return null;
}

const adjustStockForm: FormDefinition<AdjustStockDraft> = {
  id: "inventory.adjust-stock",
  version: 1,
  label: "Adjust Stock",
  presentation: "sheet",
  initialDraft: () => ({ step: 0, savedStep: -1, delta: "", reason: "" }) as AdjustStockDraft,
  steps: [
    {
      id: "fields",
      label: "Adjust Stock",
      Fields,
      validate,
      save: async (draft, _setDraft, context) => {
        const itemId = context.inventoryItemId;
        if (!itemId) {
          return { ok: false, draft, error: "Item not found — go back and try again." };
        }
        const res = await useInventoryStore.getState().adjustStock(itemId, {
          inventory_item_id: itemId,
          delta: Number(draft.delta),
          reason: draft.reason.trim(),
        });
        if (!res.ok) {
          toast.error("Couldn't adjust stock", { description: res.error, duration: 8000 });
          return { ok: false, draft, error: res.error };
        }
        return { ok: true, draft };
      },
    },
  ],
};

registerForm(adjustStockForm);
