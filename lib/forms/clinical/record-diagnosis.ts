import { router } from "expo-router";
import { registerForm } from "@/lib/forms/registry";
import type { FormDefinition } from "@/types/forms";
import { encounterStep } from "./record-diagnosis-encounter-step";
import { diagnosisStep } from "./record-diagnosis-diagnosis-step";
import {
  DEFAULT_RECORD_DIAGNOSIS_DRAFT,
  type RecordDiagnosisDraft,
} from "./record-diagnosis-types";

const recordDiagnosisForm: FormDefinition<RecordDiagnosisDraft> = {
  id: "clinical.record-diagnosis",
  version: 1,
  label: "Record Diagnosis",
  presentation: "sheet",
  initialDraft: () => DEFAULT_RECORD_DIAGNOSIS_DRAFT,
  steps: [encounterStep, diagnosisStep],
  onComplete: () => router.back(),
};

registerForm(recordDiagnosisForm);
