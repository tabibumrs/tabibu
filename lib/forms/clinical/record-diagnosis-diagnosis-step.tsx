import { useMemo } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { toast } from "@/components/ui/toast";
import { useReferenceStore } from "@/store/reference-store";
import { useVisitsStore } from "@/store/visits-store";
import { searchConcepts, DIAGNOSIS_CONCEPT_CLASS_NAME } from "./concept-search";
import { enumOptions } from "@/lib/forms";
import type { FieldConfig } from "@/components/ui/dynamic-form";
import type { FormStep } from "@/types/forms";
import type { CreateEncounterDiagnosisRequest } from "@/types/visits";
import type { RecordDiagnosisDraft } from "./record-diagnosis-types";

const searchDiagnosisConcepts = (query: string) =>
  searchConcepts(query, DIAGNOSIS_CONCEPT_CLASS_NAME);

/** Rank has no backend catalog entry — encounter_diagnosis.rank is a plain
 * text column (defaults "primary" server-side), not DB-enum-constrained,
 * unlike certainty/severity below. Primary/Secondary is the only
 * convention OpenMRS itself uses here. */
const RANK_OPTIONS = [
  { label: "Primary", value: "primary" },
  { label: "Secondary", value: "secondary" },
];

function Fields({
  draft,
  setDraft,
}: {
  draft: RecordDiagnosisDraft;
  setDraft: (next: RecordDiagnosisDraft) => void;
}) {
  const enums = useReferenceStore((s) => s.enums);
  const step = draft.diagnosisStep;

  function setStep(next: Partial<typeof step>) {
    setDraft({ ...draft, diagnosisStep: { ...step, ...next } });
  }

  const fields: FieldConfig[] = useMemo(
    () => [
      {
        key: "diagnosis_concept_uuid",
        label: "Diagnosis",
        type: "async-select",
        half: false,
        placeholder: "Search diagnoses…",
        onSearch: searchDiagnosisConcepts,
        selectedLabel: step.diagnosis_name,
        onSelect: (value, label) =>
          setDraft({
            ...draft,
            diagnosisStep: {
              ...step,
              diagnosis_concept_uuid: value,
              diagnosis_name: label,
              diagnosis_non_coded: "",
            },
          }),
      },
      {
        key: "diagnosis_non_coded",
        label: "Or specify diagnosis",
        half: false,
        placeholder: "Not listed? Type it here",
        disabled: !!step.diagnosis_concept_uuid,
      },
      {
        key: "certainty",
        label: "Certainty",
        type: "select",
        placeholder: "Provisional (default)",
        options: enumOptions(enums.certainty ?? []),
      },
      {
        key: "rank",
        label: "Rank",
        type: "select",
        placeholder: "Primary (default)",
        options: RANK_OPTIONS,
      },
      {
        key: "severity",
        label: "Severity",
        type: "select",
        placeholder: "Unknown",
        options: enumOptions(enums.severity ?? []),
      },
    ],
    // The full `draft`/`step` (not just the couple of fields read directly)
    // because diagnosis_concept_uuid's own onSelect closes over them to
    // build the next draft — a narrower dep list would let that closure
    // spread stale state and silently drop edits made since the last
    // recompute (same reasoning as record-condition.tsx's own Fields).
    [enums, draft, step, setDraft],
  );

  return (
    <FormBody
      fields={fields}
      values={step}
      onFieldChange={(key, value) => setStep({ [key]: value })}
    />
  );
}

function validate(draft: RecordDiagnosisDraft): string | null {
  if (!draft.createdEncounter) {
    return "Encounter not found — go back and try again.";
  }
  const step = draft.diagnosisStep;
  if (!step.diagnosis_concept_uuid && !step.diagnosis_non_coded.trim()) {
    return "Search for a diagnosis or specify one.";
  }
  return null;
}

async function save(draft: RecordDiagnosisDraft) {
  const encounterId = draft.createdEncounter?.id;
  if (!encounterId) {
    return {
      ok: false as const,
      draft,
      error: "Encounter not found — go back and try again.",
    };
  }

  const step = draft.diagnosisStep;
  const body: CreateEncounterDiagnosisRequest = {
    diagnosis_concept_uuid: step.diagnosis_concept_uuid || undefined,
    diagnosis_non_coded: step.diagnosis_concept_uuid
      ? undefined
      : step.diagnosis_non_coded.trim() || undefined,
    certainty: step.certainty || undefined,
    rank: step.rank || undefined,
    severity: step.severity || undefined,
  };

  const res = await useVisitsStore
    .getState()
    .createEncounterDiagnosis(encounterId, body);
  if (!res.ok) {
    toast.error("Couldn't record the diagnosis", {
      description: res.error,
      duration: 8000,
    });
    return { ok: false as const, draft, error: res.error };
  }

  return { ok: true as const, draft };
}

export const diagnosisStep: FormStep<RecordDiagnosisDraft> = {
  id: "diagnosis",
  label: "Diagnosis",
  Fields,
  validate,
  save,
};
