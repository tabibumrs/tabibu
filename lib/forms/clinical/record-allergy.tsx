import { useEffect, useMemo, useState } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { registerForm } from "@/lib/forms/registry";
import { enumOptions } from "@/lib/forms";
import { toast } from "@/components/ui/toast";
import { useReferenceStore } from "@/store/reference-store";
import { useClinicalStore } from "@/store/clinical-store";
import { useConceptsStore } from "@/store/concepts-store";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { SelectOption } from "@/components/ui/select";
import type { FormDefinition, FormDraft } from "@/types/forms";
import type { RecordAllergyRequest } from "@/types/clinical";

interface RecordAllergyValues extends FormValues {
  category: string;
  allergen_concept_uuid: string;
  allergen_non_coded: string;
  reaction_concept_uuid: string;
  reaction_non_coded: string;
  severity: string;
  onset_date: Date | undefined;
  comment: string;
}

interface RecordAllergyDraft extends FormDraft, RecordAllergyValues {}

/** The Reference Application's own allergy concept sets — real CIEL
 * concepts (OpenMRS's own dictionary, verified against OCL), mirroring the
 * backend's modules/clinical/models.ConceptUUIDCommon*Set constants.
 * Membership isn't enforced server-side — these only power suggestions;
 * allergen_non_coded/reaction_non_coded (free text) always works too.
 * "other" category has no matching CIEL set — free text only. */
const ALLERGEN_SET_UUID_BY_CATEGORY: Record<string, string> = {
  drug: "162552AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  food: "162553AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  environment: "162554AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
};
const REACTION_SET_UUID = "162555AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

function useConceptOptions(setUuid: string | undefined): SelectOption[] {
  const [options, setOptions] = useState<SelectOption[]>([]);
  useEffect(() => {
    if (!setUuid) {
      setOptions([]);
      return;
    }
    let cancelled = false;
    useConceptsStore
      .getState()
      .listConceptSetMembers(setUuid, { per_page: 100 })
      .then((res) => {
        if (!cancelled && res.ok) {
          setOptions(
            res.data.data.map((m) => ({ label: m.name, value: m.uuid })),
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [setUuid]);
  return options;
}

function Fields({
  draft,
  setDraft,
}: {
  draft: RecordAllergyDraft;
  setDraft: (next: RecordAllergyDraft) => void;
}) {
  const enums = useReferenceStore((s) => s.enums);
  const allergenOptions = useConceptOptions(
    ALLERGEN_SET_UUID_BY_CATEGORY[draft.category],
  );
  const reactionOptions = useConceptOptions(REACTION_SET_UUID);

  const fields: FieldConfig[] = useMemo(
    () => [
      {
        key: "category",
        label: "Category",
        type: "select",
        required: true,
        placeholder: "Select…",
        options: enumOptions(enums.allergy_category ?? []),
      },
      {
        key: "allergen_concept_uuid",
        label: "Common allergen",
        type: "select",
        half: false,
        searchable: true,
        placeholder: draft.category
          ? "Select if listed…"
          : "Choose a category first",
        options: allergenOptions,
        disabled: !draft.category,
      },
      {
        key: "allergen_non_coded",
        label: "Or specify allergen",
        half: false,
        placeholder: "e.g. Penicillin",
      },
      {
        key: "reaction_concept_uuid",
        label: "Common reaction",
        type: "select",
        half: false,
        searchable: true,
        placeholder: "Select if listed…",
        options: reactionOptions,
      },
      {
        key: "reaction_non_coded",
        label: "Or specify reaction",
        half: false,
        placeholder: "e.g. Rash",
      },
      {
        key: "severity",
        label: "Severity",
        type: "select",
        half: false,
        placeholder: "Unknown",
        options: enumOptions(enums.severity ?? []),
      },
      {
        key: "onset_date",
        label: "Onset date",
        type: "date",
        half: false,
        max: new Date(),
      },
      {
        key: "comment",
        label: "Notes",
        type: "textarea",
        placeholder: "Additional notes",
      },
    ],
    [enums, allergenOptions, reactionOptions, draft.category],
  );

  return (
    <FormBody
      fields={fields}
      values={draft}
      onFieldChange={(key, value) => setDraft({ ...draft, [key]: value })}
    />
  );
}

function validate(draft: RecordAllergyDraft): string | null {
  if (!draft.category) return "Category is required.";
  if (!draft.allergen_concept_uuid && !draft.allergen_non_coded.trim()) {
    return "Select a common allergen or specify one.";
  }
  return null;
}

const recordAllergyForm: FormDefinition<RecordAllergyDraft> = {
  id: "clinical.record-allergy",
  version: 1,
  label: "Record Allergy",
  presentation: "sheet",
  initialDraft: () =>
    ({
      step: 0,
      savedStep: -1,
      category: "",
      allergen_concept_uuid: "",
      allergen_non_coded: "",
      reaction_concept_uuid: "",
      reaction_non_coded: "",
      severity: "",
      onset_date: undefined,
      comment: "",
    }) as RecordAllergyDraft,
  steps: [
    {
      id: "fields",
      label: "Record Allergy",
      Fields,
      validate,
      save: async (draft, _setDraft, context) => {
        const patientId = context.patientId;
        if (!patientId) {
          return {
            ok: false,
            draft,
            error: "Patient record not found — go back and try again.",
          };
        }
        const body: RecordAllergyRequest = {
          category: draft.category,
          allergen_concept_uuid: draft.allergen_concept_uuid || undefined,
          allergen_non_coded: draft.allergen_concept_uuid
            ? undefined
            : draft.allergen_non_coded.trim() || undefined,
          reaction_concept_uuid: draft.reaction_concept_uuid || undefined,
          reaction_non_coded: draft.reaction_concept_uuid
            ? undefined
            : draft.reaction_non_coded.trim() || undefined,
          severity: draft.severity || undefined,
          onset_date: draft.onset_date
            ? draft.onset_date.toISOString().slice(0, 10)
            : undefined,
          comment: draft.comment.trim() || undefined,
        };

        const res = await useClinicalStore
          .getState()
          .recordAllergy(patientId, body);
        if (!res.ok) {
          toast.error("Couldn't record the allergy", {
            description: res.error,
            duration: 8000,
          });
          return { ok: false, draft, error: res.error };
        }
        return { ok: true, draft };
      },
    },
  ],
  // onComplete omitted — the host's default (dismiss) is exactly right for
  // a simple single-step form.
};

registerForm(recordAllergyForm);
