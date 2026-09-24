import type { FormDraft } from "@/types/forms";
import type { FormValues } from "@/components/ui/dynamic-form";
import type { Encounter } from "@/types/visits";
import type { EncounterStepDraft } from "./collect-vitals-types";

export interface DiagnosisStepDraft extends FormValues {
  diagnosis_concept_uuid: string;
  diagnosis_name: string;
  diagnosis_non_coded: string;
  certainty: string;
  rank: string;
  severity: string;
}

export interface RecordDiagnosisDraft extends FormDraft {
  encounterStep: EncounterStepDraft;
  createdEncounter: Encounter | null;
  diagnosisStep: DiagnosisStepDraft;
}

export const DEFAULT_RECORD_DIAGNOSIS_DRAFT: RecordDiagnosisDraft = {
  step: 0,
  savedStep: -1,
  encounterStep: { encounter_type_id: "", department_id: "" },
  createdEncounter: null,
  diagnosisStep: {
    diagnosis_concept_uuid: "",
    diagnosis_name: "",
    diagnosis_non_coded: "",
    certainty: "",
    rank: "",
    severity: "",
  },
};
