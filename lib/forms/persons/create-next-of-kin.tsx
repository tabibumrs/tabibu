import { useMemo } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { registerForm } from "@/lib/forms/registry";
import { toast } from "@/components/ui/toast";
import { enumOptions } from "@/lib/forms";
import { useReferenceStore } from "@/store/reference-store";
import { usePersonsStore } from "@/store/persons-store";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { FormDefinition, FormDraft } from "@/types/forms";
import type { Sex } from "@/types/enums";

interface CreateNextOfKinValues extends FormValues {
  given_name: string;
  family_name: string;
  primary_phone: string;
  relationship_type_id: string;
  is_emergency_contact: boolean;
  sex: string;
}

interface CreateNextOfKinDraft extends FormDraft, CreateNextOfKinValues {}

function Fields({
  draft,
  setDraft,
}: {
  draft: CreateNextOfKinDraft;
  setDraft: (next: CreateNextOfKinDraft) => void;
}) {
  const relationshipTypes = useReferenceStore((s) => s.relationshipTypes);
  const sexEnum = useReferenceStore((s) => s.enums.sex);

  const fields: FieldConfig[] = useMemo(
    () => [
      { key: "given_name", label: "First name", required: true, half: true },
      { key: "family_name", label: "Family name", required: true, half: true },
      { key: "primary_phone", label: "Phone", type: "phone", parser: "phone", required: true },
      {
        key: "relationship_type_id",
        label: "Relationship",
        type: "select",
        placeholder: "Select…",
        options: relationshipTypes
          .filter((t) => !t.retired)
          .map((t) => ({ label: t.a_is_to_b, value: String(t.id) })),
      },
      {
        key: "sex",
        label: "Sex",
        type: "select",
        half: true,
        placeholder: "Unknown",
        options: enumOptions(sexEnum ?? []),
      },
      {
        key: "is_emergency_contact",
        type: "checkbox",
        label: "Also an emergency contact",
        half: true,
      },
    ],
    [relationshipTypes, sexEnum],
  );

  return (
    <FormBody
      fields={fields}
      values={draft}
      onFieldChange={(key, value) => setDraft({ ...draft, [key]: value })}
    />
  );
}

export const createNextOfKinForm: FormDefinition<CreateNextOfKinDraft> = {
  id: "persons.create-next-of-kin",
  version: 1,
  label: "Add Next of Kin",
  presentation: "sheet",
  initialDraft: () =>
    ({
      step: 0,
      savedStep: -1,
      given_name: "",
      family_name: "",
      primary_phone: "",
      relationship_type_id: "",
      is_emergency_contact: false,
      sex: "",
    }) as CreateNextOfKinDraft,
  steps: [
    {
      id: "fields",
      label: "Add Next of Kin",
      Fields,
      save: async (draft, _setDraft, context) => {
        const personId = context.personId;
        if (!personId) {
          return { ok: false, draft, error: "Person not found — go back and try again." };
        }
        if (!draft.given_name || !draft.family_name || !draft.primary_phone) {
          return { ok: false, draft, error: "First name, family name, and phone are required." };
        }

        const res = await usePersonsStore.getState().createNextOfKin(personId, {
          given_name: draft.given_name,
          family_name: draft.family_name,
          primary_phone: draft.primary_phone,
          is_emergency_contact: draft.is_emergency_contact,
          relationship_type_id: draft.relationship_type_id
            ? Number(draft.relationship_type_id)
            : undefined,
          sex: (draft.sex || undefined) as Sex | undefined,
        });
        if (!res.ok) {
          toast.error("Couldn't add next of kin", {
            description: res.error,
            duration: 8000,
          });
          return { ok: false, draft, error: res.error };
        }
        return { ok: true, draft };
      },
    },
  ],
  // onComplete omitted — the host's default (dismiss) is exactly right;
  // the detail screen's own "Next of kin" card refetches on the sheet
  // closing (see PersonDetailContent's own effect).
};

registerForm(createNextOfKinForm);
