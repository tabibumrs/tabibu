import type { FieldOverrides } from "@/components/ui/dynamic-form";
import { normalizePhoneValue } from "@/components/ui/phone-input";
import { toast } from "@/components/ui/toast";
import { diff, enumOptions } from "@/lib/forms";
import { usePersonsStore } from "@/store/persons-store";
import type {
  NextOfKinRequest,
  RelationshipType,
  UpdatePersonRequest,
  UpdateRelationshipRequest,
} from "@/types/persons";
import type { NextOfKinDraft } from "../register-types";

/** Only the fields hasIncompleteListItem/validateFields need to know about
 * — both only ever iterate `Object.keys(config)`, so bookkeeping fields
 * absent here are equivalent to being marked hidden. */
export const nextOfKinValidateConfig: FieldOverrides<NextOfKinDraft> = {
  given_name: { required: true, parser: "name" },
  family_name: { required: true, parser: "name" },
  sex: { required: true },
  relationship_type_id: { required: true },
  primary_phone: { required: true, parser: "phone" },
};

/** A previous save could have persisted a bare dial code (e.g. the user
 * picked a country, then deleted the number they'd typed) — resolve it
 * back to empty before either the incomplete-row check or a save sees it. */
export function normalizeNextOfKin(nextOfKin: NextOfKinDraft[]): NextOfKinDraft[] {
  return nextOfKin.map((k) => ({
    ...k,
    primary_phone: normalizePhoneValue(k.primary_phone),
  }));
}

export function buildNextOfKinConfig(
  enums: Record<string, string[]>,
  relationshipTypes: RelationshipType[],
): FieldOverrides<NextOfKinDraft> {
  return {
    personId: { hidden: true },
    relationshipId: { hidden: true },
    savedPerson: { hidden: true },
    savedRelationship: { hidden: true },
    given_name: {
      ...nextOfKinValidateConfig.given_name,
      label: "First name",
      half: true,
    },
    family_name: {
      ...nextOfKinValidateConfig.family_name,
      label: "Family name",
      half: true,
    },
    sex: {
      ...nextOfKinValidateConfig.sex,
      type: "select",
      half: true,
      placeholder: "Unknown",
      options: enumOptions(enums.sex ?? []),
    },
    // b_is_to_a describes the kin's relation to the patient (the kin is
    // PersonB, the patient is PersonA in repo.CreateNextOfKin) — e.g.
    // b_is_to_a: "Daughter" reads as "this person is the patient's
    // daughter", which is what's being asked here.
    relationship_type_id: {
      ...nextOfKinValidateConfig.relationship_type_id,
      label: "Relationship",
      type: "select",
      placeholder: "Next of kin (default)",
      half: true,
      options: relationshipTypes.map((rt) => ({
        label: rt.b_is_to_a,
        value: String(rt.id),
      })),
    },
    primary_phone: {
      ...nextOfKinValidateConfig.primary_phone,
      label: "Phone",
      type: "phone",
    },
    is_emergency_contact: { type: "checkbox", label: "Emergency contact" },
  };
}

/** Each row is either created (new) or diff-updated across its two
 * independent backend calls (the kin's own Person fields via
 * updatePerson, the Relationship's is_emergency_contact/
 * relationship_type_id via updateRelationship). */
export async function saveNextOfKin(
  personId: string,
  nextOfKin: NextOfKinDraft[],
): Promise<{ nextOfKin: NextOfKinDraft[]; failures: string[] }> {
  const { createNextOfKin, updateRelationship, updatePerson } =
    usePersonsStore.getState();
  const failures: string[] = [];
  let result = normalizeNextOfKin(nextOfKin);

  for (const kin of result) {
    const touched =
      kin.given_name.trim() || kin.family_name.trim() || kin.primary_phone.trim();
    if (kin.personId === null) {
      if (!touched) continue;
      const {
        personId: _p,
        relationshipId: _r,
        savedPerson: _sp,
        savedRelationship: _sr,
        relationship_type_id,
        sex,
        ...kinRest
      } = kin;
      const kinBody: NextOfKinRequest = {
        ...kinRest,
        relationship_type_id: Number(relationship_type_id) || undefined,
        sex: sex || undefined,
      };
      const res = await createNextOfKin(personId, kinBody);
      if (!res.ok) {
        failures.push(`Next of kin: ${res.error}`);
        toast.error("Couldn't save next of kin", {
          description: res.error,
          duration: 8000,
        });
      } else {
        result = result.map((k) =>
          k === kin
            ? {
                ...k,
                personId: res.data.person.id,
                relationshipId: res.data.relationship.id,
                savedPerson: {
                  given_name: kin.given_name,
                  family_name: kin.family_name,
                  primary_phone: kin.primary_phone,
                  sex: kin.sex || undefined,
                },
                savedRelationship: {
                  is_emergency_contact: kin.is_emergency_contact,
                  relationship_type_id: kin.relationship_type_id,
                },
              }
            : k,
        );
      }
      continue;
    }

    let updatedKin = kin;
    const currentPerson: UpdatePersonRequest = {
      given_name: kin.given_name,
      family_name: kin.family_name,
      primary_phone: kin.primary_phone,
      sex: kin.sex || undefined,
    };
    const personChanged = kin.savedPerson
      ? diff(kin.savedPerson, currentPerson)
      : currentPerson;
    if (Object.keys(personChanged).length > 0) {
      const res = await updatePerson(kin.personId, personChanged);
      if (!res.ok) {
        failures.push(`Next of kin: ${res.error}`);
        toast.error("Couldn't save next of kin", {
          description: res.error,
          duration: 8000,
        });
      } else {
        updatedKin = { ...updatedKin, savedPerson: currentPerson };
      }
    }
    if (kin.relationshipId !== null) {
      const relBody: UpdateRelationshipRequest = {};
      if (
        kin.is_emergency_contact !== kin.savedRelationship?.is_emergency_contact
      ) {
        relBody.is_emergency_contact = kin.is_emergency_contact;
      }
      if (
        kin.relationship_type_id !==
        (kin.savedRelationship?.relationship_type_id ?? "")
      ) {
        relBody.relationship_type_id = Number(kin.relationship_type_id) || undefined;
      }
      if (Object.keys(relBody).length > 0) {
        const res = await updateRelationship(personId, kin.relationshipId, relBody);
        if (!res.ok) {
          failures.push(`Next of kin: ${res.error}`);
          toast.error("Couldn't save next of kin", {
            description: res.error,
            duration: 8000,
          });
        } else {
          updatedKin = {
            ...updatedKin,
            savedRelationship: {
              is_emergency_contact: kin.is_emergency_contact,
              relationship_type_id: kin.relationship_type_id,
            },
          };
        }
      }
    }
    if (updatedKin !== kin) {
      result = result.map((k) => (k === kin ? updatedKin : k));
    }
  }

  return { nextOfKin: result, failures };
}
