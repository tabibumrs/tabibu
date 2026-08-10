import { useMemo } from "react";
import { DynamicForm, validateFields, type FieldOverrides } from "@/components/ui/dynamic-form";
import { normalizePhoneValue } from "@/components/ui/phone-input";
import { toast } from "@/components/ui/toast";
import { diff, enumOptions, stripBlank } from "@/lib/forms";
import { usePatientsStore } from "@/store/patients-store";
import { useReferenceStore } from "@/store/reference-store";
import type { FormStep } from "@/types/forms";
import type { RegisterPatientRequest } from "@/types/patients";
import type { DemographicsDraft, RegistrationDraftData } from "./register-types";

/** Format-only checks (parser), no hooks — the render config below spreads
 * this and layers label/required/half/order/options on top, so
 * required/format rules are declared exactly once per field.
 * validateFields never reads `options`, so this doesn't need live
 * reference-store data. */
const demographicsValidateConfig: FieldOverrides<DemographicsDraft> = {
  given_name: { parser: "name" },
  family_name: { parser: "name" },
  middle_name: { parser: "name" },
  primary_phone: { parser: "phone" },
  alt_phone: { parser: "phone" },
  email: { parser: "email" },
};

function normalizedDemographics(draft: RegistrationDraftData): DemographicsDraft {
  const { birthdate } = draft.demographics;
  return {
    ...draft.demographics,
    // A resumed draft's birthdate round-tripped through AsyncStorage/JSON
    // as a plain "YYYY-MM-DD" string, not a real Date instance (JSON has no
    // Date type) — both DynamicForm's DatePicker and save()'s own
    // .toISOString() call need an actual Date, so coerce it back here
    // rather than at each call site.
    birthdate: !birthdate
      ? undefined
      : birthdate instanceof Date
        ? birthdate
        : new Date(birthdate),
    // A previous save could have persisted a bare dial code (e.g. the
    // user picked a country, then deleted the number they'd typed) —
    // resolve it back to empty before either check below sees it, rather
    // than showing a half-filled phone field that'll just fail validation
    // again.
    primary_phone: normalizePhoneValue(draft.demographics.primary_phone),
    alt_phone: normalizePhoneValue(draft.demographics.alt_phone),
  };
}

function Fields({
  draft,
  setDraft,
}: {
  draft: RegistrationDraftData;
  setDraft: (next: RegistrationDraftData) => void;
}) {
  const enums = useReferenceStore((s) => s.enums);

  const demographicsConfig: FieldOverrides<DemographicsDraft> = useMemo(
    () => ({
      given_name: {
        ...demographicsValidateConfig.given_name,
        label: "First name",
        required: true,
        half: true,
        order: 1,
      },
      family_name: {
        ...demographicsValidateConfig.family_name,
        label: "Family name",
        required: true,
        half: true,
        order: 2,
      },
      middle_name: {
        ...demographicsValidateConfig.middle_name,
        label: "Middle name",
        half: true,
        order: 3,
      },
      salutation: { half: true, order: 4, placeholder: "e.g. Mr, Mrs, Dr" },
      sex: {
        type: "select",
        required: true,
        half: true,
        order: 5,
        placeholder: "Select…",
        options: enumOptions(enums.sex ?? []),
      },
      birthdate: { type: "date", half: true, order: 6, max: new Date() },
      birthdate_estimated: {
        type: "checkbox",
        order: 7,
        label: "Date of birth is estimated",
      },
      blood_group: {
        type: "select",
        half: true,
        order: 8,
        placeholder: "Unknown",
        options: enumOptions(enums.blood_group ?? []),
      },
      allergy_status: {
        label: "Allergies",
        half: true,
        order: 9,
        placeholder: "e.g. No known allergies",
      },
      primary_phone: {
        ...demographicsValidateConfig.primary_phone,
        type: "phone",
        label: "Phone",
        half: true,
        order: 10,
      },
      alt_phone: {
        ...demographicsValidateConfig.alt_phone,
        type: "phone",
        label: "Alternate phone",
        half: true,
        order: 11,
      },
      email: { ...demographicsValidateConfig.email, half: true, order: 12 },
    }),
    [enums],
  );

  return (
    <DynamicForm<DemographicsDraft>
      model={normalizedDemographics(draft)}
      config={demographicsConfig}
      onChange={(demographics: DemographicsDraft) =>
        setDraft({ ...draft, demographics })
      }
    />
  );
}

function validate(draft: RegistrationDraftData): string | null {
  const d = normalizedDemographics(draft);
  if (!d.given_name.trim() || !d.family_name.trim() || !d.sex) {
    return "First name, family name, and sex are required.";
  }
  const formatErrors = validateFields(d, demographicsValidateConfig);
  if (Object.keys(formatErrors).length > 0) {
    return Object.values(formatErrors).join("\n");
  }
  return null;
}

async function save(draft: RegistrationDraftData) {
  const d = normalizedDemographics(draft);
  const body: RegisterPatientRequest = {
    ...d,
    birthdate: d.birthdate ? d.birthdate.toISOString().slice(0, 10) : "",
  };
  const { registerPatient, updatePatient } = usePatientsStore.getState();

  if (!draft.patient) {
    const result = await registerPatient(
      stripBlank(body) as RegisterPatientRequest,
    );
    if (!result.ok) {
      toast.error("Couldn't register the patient", {
        description: result.error,
        duration: 8000,
      });
      return { ok: false as const, draft, error: result.error };
    }
    return {
      ok: true as const,
      draft: {
        ...draft,
        demographics: d,
        patient: result.data,
        demographicsSaved: body,
      },
    };
  }

  // Already registered — this is a re-visit after Back (or a resumed
  // draft). Edit in place via PUT /patients/:id, sending only the fields
  // that changed since the last save.
  const changed = draft.demographicsSaved
    ? diff(draft.demographicsSaved, body)
    : body;
  if (Object.keys(changed).length === 0) {
    return { ok: true as const, draft: { ...draft, demographics: d } };
  }

  const result = await updatePatient(draft.patient.id, stripBlank(changed));
  if (!result.ok) {
    toast.error("Couldn't update the patient", {
      description: result.error,
      duration: 8000,
    });
    return { ok: false as const, draft, error: result.error };
  }
  return {
    ok: true as const,
    draft: {
      ...draft,
      demographics: d,
      patient: result.data,
      demographicsSaved: body,
    },
  };
}

export const demographicsStep: FormStep<RegistrationDraftData> = {
  id: "demographics",
  label: "Demographics",
  Fields,
  validate,
  save,
};
