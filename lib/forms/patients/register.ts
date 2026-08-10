import { router } from "expo-router";
import { registerForm } from "@/lib/forms/registry";
import type { FormDefinition } from "@/types/forms";
import { additionalInfoStep } from "./register-additional-info-step";
import { demographicsStep } from "./register-demographics-step";
import { identificationStep } from "./register-identification-step";
import { DEFAULT_DRAFT, type RegistrationDraftData } from "./register-types";
import { visitStep } from "./register-visit-step";

const patientsRegisterForm: FormDefinition<RegistrationDraftData> = {
  id: "patients.register",
  version: 1,
  label: "Register Patient",
  presentation: "screen",
  initialDraft: () => DEFAULT_DRAFT,
  steps: [demographicsStep, additionalInfoStep, identificationStep, visitStep],
  onComplete: () => router.replace("/triage"),
};

registerForm(patientsRegisterForm);
