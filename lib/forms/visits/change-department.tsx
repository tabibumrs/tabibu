import { useMemo } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { registerForm } from "@/lib/forms/registry";
import { toast } from "@/components/ui/toast";
import { useReferenceStore } from "@/store/reference-store";
import { useVisitsStore } from "@/store/visits-store";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { FormDefinition, FormDraft } from "@/types/forms";

interface ChangeDepartmentValues extends FormValues {
  department_id: string;
}

interface ChangeDepartmentDraft extends FormDraft, ChangeDepartmentValues {}

function Fields({
  draft,
  setDraft,
}: {
  draft: ChangeDepartmentDraft;
  setDraft: (next: ChangeDepartmentDraft) => void;
}) {
  const departments = useReferenceStore((s) => s.departments);

  const fields: FieldConfig[] = useMemo(
    () => [
      {
        key: "department_id",
        label: "Department",
        type: "select",
        required: true,
        placeholder: "Select…",
        options: departments.map((d) => ({ label: d.name, value: String(d.id) })),
      },
    ],
    [departments],
  );

  return (
    <FormBody
      fields={fields}
      values={draft}
      onFieldChange={(key, value) => setDraft({ ...draft, [key]: value })}
    />
  );
}

const changeDepartmentForm: FormDefinition<ChangeDepartmentDraft> = {
  id: "visits.change-department",
  version: 1,
  label: "Change Department",
  presentation: "sheet",
  initialDraft: () =>
    ({ step: 0, savedStep: -1, department_id: "" }) as ChangeDepartmentDraft,
  steps: [
    {
      id: "fields",
      label: "Change Department",
      Fields,
      save: async (draft, _setDraft, context) => {
        const visitId = context.visitId ? Number(context.visitId) : 0;
        if (!visitId) {
          return {
            ok: false,
            draft,
            error: "Visit not found — go back and try again.",
          };
        }
        if (!draft.department_id) {
          return { ok: false, draft, error: "Select a department." };
        }

        const res = await useVisitsStore.getState().updateVisit(visitId, {
          department_id: Number(draft.department_id),
        });
        if (!res.ok) {
          toast.error("Couldn't change the department", {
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

registerForm(changeDepartmentForm);
