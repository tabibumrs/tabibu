import { useMemo } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { registerForm } from "@/lib/forms/registry";
import { toast } from "@/components/ui/toast";
import { useInventoryStore } from "@/store/inventory-store";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { FormDefinition, FormDraft } from "@/types/forms";
import type { CreateDrugRequest } from "@/types/inventory";

interface CreateDrugValues extends FormValues {
  concept_id: string;
  generic_name: string;
  strength: string;
  dosage_form: string;
  therapeutic_class: string;
  schedule_class: string;
  is_controlled: boolean;
}

interface CreateDrugDraft extends FormDraft, CreateDrugValues {}

function Fields({
  draft,
  setDraft,
}: {
  draft: CreateDrugDraft;
  setDraft: (next: CreateDrugDraft) => void;
}) {
  const fields: FieldConfig[] = useMemo(
    () => [
      { key: "generic_name", label: "Generic name", half: false },
      { key: "concept_id", label: "Concept ID", type: "number", half: false },
      {
        key: "strength",
        label: "Strength",
        half: false,
        placeholder: "e.g. 500mg",
      },
      {
        key: "dosage_form",
        label: "Dosage form",
        half: false,
        placeholder: "e.g. tablet, syrup",
      },
      {
        key: "therapeutic_class",
        label: "Therapeutic class",
        half: false,
        placeholder: "e.g. Analgesic",
      },
      {
        key: "schedule_class",
        label: "Schedule class",
        half: false,
        placeholder: "e.g. Schedule II",
      },
      {
        key: "is_controlled",
        label: "Controlled substance",
        type: "boolean",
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

function validate(draft: CreateDrugDraft): string | null {
  if (!draft.generic_name.trim()) return "Generic name is required.";
  if (!draft.concept_id) return "Concept ID is required.";
  return null;
}

const createDrugForm: FormDefinition<CreateDrugDraft> = {
  id: "inventory.create-drug",
  version: 1,
  label: "New Drug",
  presentation: "sheet",
  initialDraft: () =>
    ({
      step: 0,
      savedStep: -1,
      concept_id: "",
      generic_name: "",
      strength: "",
      dosage_form: "",
      therapeutic_class: "",
      schedule_class: "",
      is_controlled: false,
    }) as CreateDrugDraft,
  steps: [
    {
      id: "fields",
      label: "New Drug",
      Fields,
      validate,
      save: async (draft) => {
        const body: CreateDrugRequest = {
          concept_id: Number(draft.concept_id),
          generic_name: draft.generic_name.trim(),
          strength: draft.strength.trim() || undefined,
          dosage_form: draft.dosage_form.trim() || undefined,
          therapeutic_class: draft.therapeutic_class.trim() || undefined,
          schedule_class: draft.schedule_class.trim() || undefined,
          is_controlled: draft.is_controlled,
        };
        const res = await useInventoryStore.getState().createDrug(body);
        if (!res.ok) {
          toast.error("Couldn't create the drug", {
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

registerForm(createDrugForm);
