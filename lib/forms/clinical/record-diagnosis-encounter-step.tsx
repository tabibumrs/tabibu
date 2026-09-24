import { useMemo } from "react";
import { DynamicForm, type FieldOverrides } from "@/components/ui/dynamic-form";
import { toast } from "@/components/ui/toast";
import { useReferenceStore } from "@/store/reference-store";
import { useVisitsStore } from "@/store/visits-store";
import type { FormContext, FormStep } from "@/types/forms";
import type { EncounterStepDraft } from "./collect-vitals-types";
import type { RecordDiagnosisDraft } from "./record-diagnosis-types";

function Fields({
  draft,
  setDraft,
}: {
  draft: RecordDiagnosisDraft;
  setDraft: (next: RecordDiagnosisDraft) => void;
}) {
  const encounterTypes = useReferenceStore((s) => s.encounterTypes);
  const departments = useReferenceStore((s) => s.departments);

  const config: FieldOverrides<EncounterStepDraft> = useMemo(
    () => ({
      encounter_type_id: {
        label: "Encounter type",
        type: "select",
        placeholder: "Triage (default)",
        half: false,
        options: encounterTypes.map((t) => ({
          label: t.name,
          value: String(t.id),
        })),
      },
      department_id: {
        label: "Department",
        type: "select",
        placeholder: "Select…",
        half: false,
        options: departments.map((d) => ({
          label: d.name,
          value: String(d.id),
        })),
      },
    }),
    [encounterTypes, departments],
  );

  return (
    <DynamicForm<EncounterStepDraft>
      model={draft.encounterStep}
      config={config}
      onChange={(encounterStep: EncounterStepDraft) =>
        setDraft({ ...draft, encounterStep })
      }
    />
  );
}

async function save(
  draft: RecordDiagnosisDraft,
  _setDraft: (next: RecordDiagnosisDraft) => void,
  context: FormContext,
) {
  const visitId = Number(context.visitId);
  if (!visitId) {
    return {
      ok: false as const,
      draft,
      error: "Visit not found — go back and try again.",
    };
  }

  const res = await useVisitsStore.getState().createEncounter(visitId, {
    encounter_type_id: Number(draft.encounterStep.encounter_type_id) || 0,
    chief_complaint: "",
    summary: "",
    department_id: Number(draft.encounterStep.department_id) || undefined,
  });
  if (!res.ok) {
    toast.error("Couldn't start the encounter", {
      description: res.error,
      duration: 8000,
    });
    return { ok: false as const, draft, error: res.error };
  }

  return { ok: true as const, draft: { ...draft, createdEncounter: res.data } };
}

export const encounterStep: FormStep<RecordDiagnosisDraft> = {
  id: "encounter",
  label: "Encounter",
  Fields,
  save,
};
