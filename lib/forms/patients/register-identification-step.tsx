import {
  DynamicForm,
  hasIncompleteListItem,
  type FieldOverrides,
} from "@/components/ui/dynamic-form";
import { toast } from "@/components/ui/toast";
import { diff } from "@/lib/forms";
import { usePatientsStore } from "@/store/patients-store";
import { useReferenceStore } from "@/store/reference-store";
import type { FormStep } from "@/types/forms";
import type { IdentifierDraft, RegistrationDraftData } from "./register-types";

/** Only the fields hasIncompleteListItem needs to know about — both it and
 * validateFields only ever iterate `Object.keys(config)`, so bookkeeping
 * fields absent here are equivalent to being marked hidden, no need to
 * enumerate them. */
const identifierValidateConfig: FieldOverrides<IdentifierDraft> = {
  identifier_type: { required: true },
  identifier: { required: true },
};

function Fields({
  draft,
  setDraft,
}: {
  draft: RegistrationDraftData;
  setDraft: (next: RegistrationDraftData) => void;
}) {
  const identifierTypes = useReferenceStore((s) => s.identifierTypes);

  const identifierConfig: FieldOverrides<IdentifierDraft> = {
    id: { hidden: true },
    saved: { hidden: true },
    identifier_type: {
      ...identifierValidateConfig.identifier_type,
      label: "ID type",
      type: "select",
      placeholder: "Select…",
      half: true,
      options: identifierTypes.map((t) => ({ label: t.name, value: t.name })),
    },
    identifier: {
      ...identifierValidateConfig.identifier,
      label: "ID number",
      half: true,
    },
    preferred: { hidden: true },
  };

  return (
    <DynamicForm<{ identifiers: IdentifierDraft[] }>
      model={{ identifiers: draft.identifiers }}
      config={{
        identifiers: {
          type: "list",
          label: "Identifier",
          itemConfig: identifierConfig,
          itemDefault: () => ({
            id: null,
            saved: null,
            identifier_type: "",
            identifier: "",
            preferred: false,
          }),
          itemLabel: (_item, i) => `Identifier ${i + 1}`,
          listMin: 1,
        },
      }}
      onChange={(updated: { identifiers: IdentifierDraft[] }) =>
        setDraft({ ...draft, identifiers: updated.identifiers })
      }
    />
  );
}

function validate(draft: RegistrationDraftData): string | null {
  if (!draft.patient) return "Patient record not found — go back and try again.";
  if (hasIncompleteListItem(draft.identifiers, identifierValidateConfig)) {
    return "Choose an identifier type and enter an ID number for each row.";
  }
  return null;
}

async function save(draft: RegistrationDraftData) {
  const patientId = draft.patient?.id;
  if (!patientId) {
    return {
      ok: false as const,
      draft,
      error: "Patient record not found — go back and try again.",
    };
  }

  const { createIdentifier, updateIdentifier } = usePatientsStore.getState();
  const failures: string[] = [];
  let identifiers = draft.identifiers;

  for (const item of draft.identifiers) {
    const { id: _id, saved: _saved, ...identifierBody } = item;
    if (item.id === null) {
      if (!item.identifier.trim()) continue;
      const res = await createIdentifier(patientId, identifierBody);
      if (!res.ok) {
        failures.push(`${item.identifier_type || "Identifier"}: ${res.error}`);
        toast.error(`Couldn't save ${item.identifier_type || "identifier"}`, {
          description: res.error,
          duration: 8000,
        });
      } else {
        identifiers = identifiers.map((x) =>
          x === item ? { ...x, id: res.data.id, saved: identifierBody } : x,
        );
      }
      continue;
    }
    const changed = item.saved ? diff(item.saved, identifierBody) : identifierBody;
    if (Object.keys(changed).length === 0) continue;
    const res = await updateIdentifier(patientId, item.id, changed);
    if (!res.ok) {
      failures.push(`${item.identifier_type || "Identifier"}: ${res.error}`);
      toast.error(`Couldn't save ${item.identifier_type || "identifier"}`, {
        description: res.error,
        duration: 8000,
      });
    } else {
      identifiers = identifiers.map((x) =>
        x === item ? { ...x, saved: identifierBody } : x,
      );
    }
  }

  const nextDraft = { ...draft, identifiers };
  return failures.length === 0
    ? { ok: true as const, draft: nextDraft }
    : { ok: false as const, draft: nextDraft, error: failures.join("\n") };
}

export const identificationStep: FormStep<RegistrationDraftData> = {
  id: "identification",
  label: "Identification",
  Fields,
  validate,
  save,
};
