import { useMemo } from "react";
import { View } from "react-native";
import {
  DynamicForm,
  hasIncompleteListItem,
  validateFields,
} from "@/components/ui/dynamic-form";
import { FieldLabel } from "@/components/ui/field";
import { useReferenceStore } from "@/store/reference-store";
import type { FormStep } from "@/types/forms";
import type {
  AddressDraft,
  AttributesFieldModel,
  NextOfKinDraft,
  RegistrationDraftData,
} from "../register-types";
import { addressConfig, saveAddress } from "./address";
import {
  activeAttributeTypes,
  attributesFromModel,
  buildAttributesConfig,
  buildAttributesModel,
  saveAttributes,
} from "./attributes";
import {
  buildNextOfKinConfig,
  normalizeNextOfKin,
  nextOfKinValidateConfig,
  saveNextOfKin,
} from "./next-of-kin";

function Fields({
  draft,
  setDraft,
}: {
  draft: RegistrationDraftData;
  setDraft: (next: RegistrationDraftData) => void;
}) {
  const attributeTypes = useReferenceStore((s) => s.attributeTypes);
  const enums = useReferenceStore((s) => s.enums);
  const relationshipTypes = useReferenceStore((s) => s.relationshipTypes);

  const active = useMemo(
    () => activeAttributeTypes(attributeTypes),
    [attributeTypes],
  );
  const attributesModel = useMemo(
    () => buildAttributesModel(active, draft.attributes),
    [active, draft.attributes],
  );
  const attributesConfig = useMemo(
    () => buildAttributesConfig(active),
    [active],
  );
  const nextOfKinConfig = useMemo(
    () => buildNextOfKinConfig(enums, relationshipTypes),
    [enums, relationshipTypes],
  );

  return (
    <View className="gap-6">
      <View className="gap-2">
        <FieldLabel>Home address</FieldLabel>
        <DynamicForm<AddressDraft>
          model={draft.address}
          config={addressConfig}
          onChange={(address: AddressDraft) => setDraft({ ...draft, address })}
        />
      </View>

      {attributeTypes.length > 0 ? (
        <View className="gap-2">
          <FieldLabel>Additional details</FieldLabel>
          <DynamicForm<AttributesFieldModel>
            key={active.map((t) => t.id).join(",")}
            model={attributesModel}
            config={attributesConfig}
            onChange={(updated: AttributesFieldModel) =>
              setDraft({
                ...draft,
                attributes: attributesFromModel(active, draft.attributes, updated),
              })
            }
          />
        </View>
      ) : null}

      <DynamicForm<{ nextOfKin: NextOfKinDraft[] }>
        model={{ nextOfKin: draft.nextOfKin }}
        config={{
          nextOfKin: {
            type: "list",
            label: "Next of kin",
            itemConfig: nextOfKinConfig,
            itemDefault: () => ({
              personId: null,
              relationshipId: null,
              savedPerson: null,
              savedRelationship: null,
              given_name: "",
              family_name: "",
              sex: "",
              relationship_type_id: "",
              primary_phone: "",
              is_emergency_contact: false,
            }),
            itemLabel: (_item, i) => `Next of kin ${i + 1}`,
            listMin: 0,
          },
        }}
        onChange={(updated: { nextOfKin: NextOfKinDraft[] }) =>
          setDraft({ ...draft, nextOfKin: updated.nextOfKin })
        }
      />
    </View>
  );
}

function validate(draft: RegistrationDraftData): string | null {
  // Fail fast, before any network calls, if a row the user started filling
  // in (any visible field touched — not just the required ones, so e.g.
  // picking a Relationship alone still counts) is missing one of its
  // required fields. A row with nothing touched at all is simply skipped
  // further down (not an error) — the list itself stays optional.
  const normalizedNextOfKin = normalizeNextOfKin(draft.nextOfKin);
  if (hasIncompleteListItem(normalizedNextOfKin, nextOfKinValidateConfig)) {
    return "Next of kin needs a first name, family name, and phone.";
  }
  const kinFormatErrors = normalizedNextOfKin
    .flatMap((k) => Object.values(validateFields(k, nextOfKinValidateConfig)))
    .filter((message, i, all) => all.indexOf(message) === i);
  if (kinFormatErrors.length > 0) return kinFormatErrors.join("\n");
  return null;
}

async function save(draft: RegistrationDraftData) {
  const personId = draft.patient?.id;
  if (!personId) {
    return {
      ok: false as const,
      draft,
      error: "Patient record not found — go back and try again.",
    };
  }

  const failures: string[] = [];

  // Address — create if new, PUT-a-diff if it already exists.
  const { address, error: addressError } = await saveAddress(
    personId,
    draft.address,
  );
  if (addressError) failures.push(addressError);

  // Attributes — same create-or-diff-update split, per active type.
  const attributeTypes = useReferenceStore.getState().attributeTypes;
  const { attributes, failures: attrFailures } = await saveAttributes(
    personId,
    attributeTypes,
    draft.attributes,
  );
  failures.push(...attrFailures);

  // Next of kin — each row is either created (new) or diff-updated across
  // its two independent backend calls.
  const { nextOfKin, failures: kinFailures } = await saveNextOfKin(
    personId,
    draft.nextOfKin,
  );
  failures.push(...kinFailures);

  // Persist whatever succeeded even on partial failure — a retry then only
  // re-attempts the pieces that actually failed, instead of duplicating
  // the ones that already made it to the backend.
  const nextDraft = { ...draft, address, attributes, nextOfKin };
  return failures.length === 0
    ? { ok: true as const, draft: nextDraft }
    : { ok: false as const, draft: nextDraft, error: failures.join("\n") };
}

export const additionalInfoStep: FormStep<RegistrationDraftData> = {
  id: "additional",
  label: "Address & additional info",
  Fields,
  validate,
  save,
};
