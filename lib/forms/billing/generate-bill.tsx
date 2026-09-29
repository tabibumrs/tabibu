import { useEffect, useMemo, useState } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { registerForm } from "@/lib/forms/registry";
import { toast } from "@/components/ui/toast";
import { useVisitsStore } from "@/store/visits-store";
import { useBillingStore } from "@/store/billing-store";
import { searchPatients } from "./patient-search";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { SelectOption } from "@/components/ui/select";
import type { FormDefinition, FormDraft } from "@/types/forms";

interface GenerateBillValues extends FormValues {
  patient_id: string;
  patient_name: string;
  visit_id: string;
}

interface GenerateBillDraft extends FormDraft, GenerateBillValues {}

function Fields({
  draft,
  setDraft,
}: {
  draft: GenerateBillDraft;
  setDraft: (next: GenerateBillDraft) => void;
}) {
  const fetchVisits = useVisitsStore((s) => s.fetchVisits);
  const [visitOptions, setVisitOptions] = useState<SelectOption[]>([]);

  // Reloads the visit list whenever a different patient is picked — a bill
  // is generated against one of that patient's visits.
  useEffect(() => {
    if (!draft.patient_id) return;
    let cancelled = false;
    fetchVisits({ patient_id: draft.patient_id, per_page: 20 }).then((res) => {
      if (cancelled || !res.ok) return;
      setVisitOptions(
        res.data.data.map((v) => ({
          value: String(v.id),
          label: `Visit #${v.id} — ${new Date(v.date_started).toLocaleDateString()}`,
        })),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [draft.patient_id, fetchVisits]);

  const fields: FieldConfig[] = useMemo(
    () => [
      {
        key: "patient_id",
        label: "Patient",
        type: "async-select",
        half: false,
        placeholder: "Search patients…",
        onSearch: searchPatients,
        selectedLabel: draft.patient_name,
        onSelect: (value, label) =>
          setDraft({ ...draft, patient_id: value, patient_name: label, visit_id: "" }),
      },
      {
        key: "visit_id",
        label: "Visit",
        type: "select",
        half: false,
        placeholder: draft.patient_id ? "Select a visit…" : "Pick a patient first",
        disabled: !draft.patient_id,
        options: draft.patient_id ? visitOptions : [],
      },
    ],
    [draft, setDraft, visitOptions],
  );

  return (
    <FormBody
      fields={fields}
      values={draft}
      onFieldChange={(key, value) => setDraft({ ...draft, [key]: value })}
    />
  );
}

function validate(draft: GenerateBillDraft): string | null {
  if (!draft.visit_id) return "Select a patient and visit.";
  return null;
}

const generateBillForm: FormDefinition<GenerateBillDraft> = {
  id: "billing.generate-bill",
  version: 1,
  label: "New Bill",
  presentation: "sheet",
  initialDraft: () =>
    ({ step: 0, savedStep: -1, patient_id: "", patient_name: "", visit_id: "" }) as GenerateBillDraft,
  steps: [
    {
      id: "fields",
      label: "New Bill",
      Fields,
      validate,
      save: async (draft) => {
        const res = await useBillingStore.getState().generateBill({
          visit_id: Number(draft.visit_id),
        });
        if (!res.ok) {
          toast.error("Couldn't generate the bill", { description: res.error, duration: 8000 });
          return { ok: false, draft, error: res.error };
        }
        return { ok: true, draft };
      },
    },
  ],
};

registerForm(generateBillForm);
