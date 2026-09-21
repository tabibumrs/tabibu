import { useMemo } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { registerForm } from "@/lib/forms/registry";
import { enumOptions, stripBlank } from "@/lib/forms";
import { toast } from "@/components/ui/toast";
import { useReferenceStore } from "@/store/reference-store";
import { useVisitsStore } from "@/store/visits-store";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { FormDefinition, FormDraft } from "@/types/forms";
import type { CreateVisitRequest } from "@/types/visits";

interface StartVisitValues extends FormValues {
  visit_type_id: string;
  department_id: string;
  payment_type: string;
}

interface StartVisitDraft extends FormDraft, StartVisitValues {}

/**
 * Same three fields as registration's own visit step
 * (lib/forms/patients/register-visit-step.tsx), standalone for starting a
 * new visit on an already-registered patient.
 *
 * Hand-written instead of via `lib/forms/single-step-form.tsx` because its
 * `resolveFields` takes a one-time store snapshot — if the store hasn't
 * finished loading at mount, a restored draft's value permanently shows its
 * placeholder even though the value itself is correct. Reading the store
 * reactively here (as register-visit-step.tsx also does) means the label
 * appears whenever the data actually arrives.
 */
function Fields({
  draft,
  setDraft,
}: {
  draft: StartVisitDraft;
  setDraft: (next: StartVisitDraft) => void;
}) {
  const visitTypes = useReferenceStore((s) => s.visitTypes);
  const departments = useReferenceStore((s) => s.departments);
  const enums = useReferenceStore((s) => s.enums);

  const fields: FieldConfig[] = useMemo(
    () => [
      {
        key: "visit_type_id",
        label: "Visit type",
        type: "select",
        placeholder: "Outpatient (default)",
        half: true,
        defaultMatch: "outpatient",
        options: visitTypes.map((vt) => ({
          label: vt.name,
          value: String(vt.id),
        })),
      },
      {
        key: "department_id",
        label: "Department",
        type: "select",
        placeholder: "Select…",
        half: true,
        options: departments.map((d) => ({
          label: d.name,
          value: String(d.id),
        })),
      },
      {
        key: "payment_type",
        label: "Payment method",
        type: "select",
        placeholder: "Select…",
        half: true,
        options: enumOptions(enums.payment_type ?? []),
      },
    ],
    [visitTypes, departments, enums],
  );

  return (
    <FormBody
      fields={fields}
      values={draft}
      onFieldChange={(key, value) => setDraft({ ...draft, [key]: value })}
    />
  );
}

const startVisitForm: FormDefinition<StartVisitDraft> = {
  id: "visits.start-visit",
  version: 1,
  label: "Start Visit",
  presentation: "screen", // use screen for now before we improve the sheet as you will notice selects not rendering properly in the sheet
  initialDraft: () => ({ step: 0, savedStep: -1 }) as StartVisitDraft,
  steps: [
    {
      id: "fields",
      label: "Start Visit",
      Fields,
      save: async (draft, _setDraft, context) => {
        const patientId = context.patientId;
        if (!patientId) {
          return {
            ok: false,
            draft,
            error: "Patient record not found — go back and try again.",
          };
        }
        const { step: _step, savedStep: _savedStep, ...values } = draft;
        const body = stripBlank({
          patient_id: patientId,
          visit_type_id: Number(values.visit_type_id) || 0,
          payment_type: values.payment_type,
          department_id: Number(values.department_id) || undefined,
        }) as CreateVisitRequest;
        const res = await useVisitsStore.getState().createVisit(body);
        if (!res.ok) {
          toast.error("Couldn't start the visit", {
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

registerForm(startVisitForm);
