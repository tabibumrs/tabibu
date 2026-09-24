import { router } from "expo-router";
import { registerForm } from "@/lib/forms/registry";
import type { FormDefinition } from "@/types/forms";
import { encounterStep } from "./collect-vitals-encounter-step";
import { vitalsStep } from "./collect-vitals-vitals-step";
import {
  DEFAULT_COLLECT_VITALS_DRAFT,
  type CollectVitalsDraft,
} from "./collect-vitals-types";

const collectVitalsForm: FormDefinition<CollectVitalsDraft> = {
  id: "clinical.collect-vitals",
  version: 1,
  label: "Record Vitals",
  presentation: "sheet",
  initialDraft: () => DEFAULT_COLLECT_VITALS_DRAFT,
  steps: [encounterStep, vitalsStep],
  onComplete: () => router.back(),
};

registerForm(collectVitalsForm);
