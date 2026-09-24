import { useMemo } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { registerForm } from "@/lib/forms/registry";
import { enumOptions } from "@/lib/forms";
import { toast } from "@/components/ui/toast";
import { useReferenceStore } from "@/store/reference-store";
import { useClinicalStore } from "@/store/clinical-store";
import {
  searchConcepts,
  DIAGNOSIS_CONCEPT_CLASS_NAME,
} from "./concept-search";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { FormDefinition, FormDraft } from "@/types/forms";
import type { CreatePatientConditionRequest } from "@/types/clinical";

const searchConditionConcepts = (query: string) =>
  searchConcepts(query, DIAGNOSIS_CONCEPT_CLASS_NAME);
const searchCategoryConcepts = (query: string) => searchConcepts(query);

interface RecordConditionValues extends FormValues {
  category_concept_uuid: string;
  category_name: string;
  category_non_coded: string;
  condition_concept_uuid: string;
  condition_name: string;
  condition_non_coded: string;
  laterality: string;
  severity: string;
  onset_date: Date | undefined;
  additional_detail: string;
}

interface RecordConditionDraft extends FormDraft, RecordConditionValues {}

function Fields({
  draft,
  setDraft,
}: {
  draft: RecordConditionDraft;
  setDraft: (next: RecordConditionDraft) => void;
}) {
  const enums = useReferenceStore((s) => s.enums);

  const fields: FieldConfig[] = useMemo(
    () => [
      {
        key: "condition_concept_uuid",
        label: "Condition",
        type: "async-select",
        half: false,
        placeholder: "Search conditions…",
        onSearch: searchConditionConcepts,
        selectedLabel: draft.condition_name,
        // Clears the free-text fallback in the same update a pick lands in
        // — see the coded-or-free-text comment on onFieldChange below.
        onSelect: (value, label) =>
          setDraft({
            ...draft,
            condition_concept_uuid: value,
            condition_name: label,
            condition_non_coded: "",
          }),
      },
      {
        key: "condition_non_coded",
        label: "Or specify condition",
        half: false,
        placeholder: "Not listed? Type it here",
        disabled: !!draft.condition_concept_uuid,
      },
      {
        key: "category_concept_uuid",
        label: "Category",
        type: "async-select",
        half: false,
        placeholder: "Search categories…",
        onSearch: searchCategoryConcepts,
        selectedLabel: draft.category_name,
        onSelect: (value, label) =>
          setDraft({
            ...draft,
            category_concept_uuid: value,
            category_name: label,
            category_non_coded: "",
          }),
      },
      {
        key: "category_non_coded",
        label: "Or specify category",
        half: false,
        placeholder: "Not listed? Type it here",
        disabled: !!draft.category_concept_uuid,
      },
      {
        key: "laterality",
        label: "Laterality",
        type: "select",
        placeholder: "Not applicable",
        options: enumOptions(enums.laterality ?? []),
      },
      {
        key: "severity",
        label: "Severity",
        type: "select",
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
        key: "additional_detail",
        label: "Additional detail",
        type: "textarea",
        placeholder: "Additional notes",
      },
    ],
    // The full `draft` (not just the couple of fields this list reads
    // directly) because the async-select fields' own onSelect closures
    // close over it to build the next draft — a narrower dep list would
    // let those closures spread a stale draft and silently drop edits to
    // other fields made since the last recompute.
    [enums, draft, setDraft],
  );

  return (
    <FormBody
      fields={fields}
      values={draft}
      // A pick routes through condition_concept_uuid's/category_concept_
      // uuid's own onSelect above (each needs its label too, which onChange
      // alone never carries) — this handles every other field, including
      // clearing either field back out via Combobox's ✕.
      onFieldChange={(key, value) => setDraft({ ...draft, [key]: value })}
    />
  );
}

function validate(draft: RecordConditionDraft): string | null {
  if (!draft.condition_concept_uuid && !draft.condition_non_coded.trim()) {
    return "Search for a condition or specify one.";
  }
  return null;
}

const recordConditionForm: FormDefinition<RecordConditionDraft> = {
  id: "clinical.record-condition",
  version: 1,
  label: "Record Condition",
  presentation: "sheet",
  initialDraft: () =>
    ({
      step: 0,
      savedStep: -1,
      category_concept_uuid: "",
      category_name: "",
      category_non_coded: "",
      condition_concept_uuid: "",
      condition_name: "",
      condition_non_coded: "",
      laterality: "",
      severity: "",
      onset_date: undefined,
      additional_detail: "",
    }) as RecordConditionDraft,
  steps: [
    {
      id: "fields",
      label: "Record Condition",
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
        const body: CreatePatientConditionRequest = {
          condition_concept_uuid: draft.condition_concept_uuid || undefined,
          condition_non_coded: draft.condition_concept_uuid
            ? undefined
            : draft.condition_non_coded.trim() || undefined,
          category_concept_uuid: draft.category_concept_uuid || undefined,
          category_non_coded: draft.category_concept_uuid
            ? undefined
            : draft.category_non_coded.trim() || undefined,
          laterality: draft.laterality || undefined,
          severity: draft.severity || undefined,
          onset_date: draft.onset_date
            ? draft.onset_date.toISOString().slice(0, 10)
            : undefined,
          additional_detail: draft.additional_detail.trim() || undefined,
        };

        const res = await useClinicalStore
          .getState()
          .recordCondition(patientId, body);
        if (!res.ok) {
          toast.error("Couldn't record the condition", {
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

registerForm(recordConditionForm);
