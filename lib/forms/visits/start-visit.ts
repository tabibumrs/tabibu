import { singleStepForm } from "@/lib/forms/single-step-form";
import { registerForm } from "@/lib/forms/registry";
import { enumOptions, stripBlank } from "@/lib/forms";
import { toast } from "@/components/ui/toast";
import { useReferenceStore } from "@/store/reference-store";
import { useVisitsStore } from "@/store/visits-store";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { CreateVisitRequest } from "@/types/visits";

interface StartVisitValues extends FormValues {
  visit_type_id: string;
  department_id: string;
  payment_type: string;
}

/** Same three fields as registration's own visit step
 * (lib/forms/patients/register-visit-step.tsx), standalone — for a patient
 * who's already registered but needs a new visit started later. */
async function resolveFields(): Promise<FieldConfig[]> {
  const { visitTypes, departments, enums } = useReferenceStore.getState();
  return [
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
      options: departments.map((d) => ({ label: d.name, value: String(d.id) })),
    },
    {
      key: "payment_type",
      label: "Payment method",
      type: "select",
      placeholder: "Select…",
      half: true,
      options: enumOptions(enums.payment_type ?? []),
    },
  ];
}

const startVisitForm = singleStepForm<StartVisitValues>({
  id: "visits.start-visit",
  version: 1,
  label: "Start Visit",
  presentation: "screen", // use screen for now before we improve the sheet as you will notice selects not rendering properly in the sheet
  resolveFields,
  submit: async (values, context) => {
    const patientId = context.patientId;
    if (!patientId) {
      return {
        ok: false,
        error: "Patient record not found — go back and try again.",
      };
    }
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
      return { ok: false, error: res.error };
    }
    return { ok: true, data: res.data };
  },
});

registerForm(startVisitForm);
