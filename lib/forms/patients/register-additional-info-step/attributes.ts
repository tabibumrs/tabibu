import type { FieldOverrides } from "@/components/ui/dynamic-form";
import { toast } from "@/components/ui/toast";
import { usePersonsStore } from "@/store/persons-store";
import type { PersonAttributeType } from "@/types/persons";
import type { AttributeDraft, AttributesFieldModel } from "../register-types";

/** Attribute-type catalog is dynamic (hospital-declared), so model/config
 * are built at render time, one {value: string} nested object per active
 * type, keyed by the type's own name — DynamicForm's "object" + accordion
 * display renders each as its own collapsed, expand-to-fill-in section. */
export function activeAttributeTypes(
  attributeTypes: PersonAttributeType[],
): PersonAttributeType[] {
  return attributeTypes.filter((t) => !t.retired);
}

export function buildAttributesModel(
  types: PersonAttributeType[],
  attributes: AttributeDraft[],
): AttributesFieldModel {
  const model: AttributesFieldModel = {};
  for (const t of types) {
    const existing = attributes.find((a) => a.attributeTypeId === t.id);
    model[t.name] = { value: existing?.value ?? "" };
  }
  return model;
}

export function buildAttributesConfig(
  types: PersonAttributeType[],
): FieldOverrides<AttributesFieldModel> {
  const config: FieldOverrides<AttributesFieldModel> = {};
  for (const t of types) {
    config[t.name] = {
      type: "object",
      nestedDisplay: "accordion",
      nestedConfig: {
        value: {
          label: "",
          placeholder: t.description || `Enter ${t.name.toLowerCase()}`,
        },
      },
    };
  }
  return config;
}

/** Rebuilds the whole attributes array from the live model every time the
 * user types into any attribute field, preserving each entry's own
 * attributeId/savedValue via lookup — matches the DynamicForm model's own
 * "one object per active type" shape. */
export function attributesFromModel(
  types: PersonAttributeType[],
  existing: AttributeDraft[],
  updated: AttributesFieldModel,
): AttributeDraft[] {
  return types.map((t) => {
    const found = existing.find((a) => a.attributeTypeId === t.id);
    return {
      attributeTypeId: t.id,
      value: updated[t.name]?.value ?? "",
      attributeId: found?.attributeId ?? null,
      savedValue: found?.savedValue ?? null,
    };
  });
}

/** Same create-or-diff-update split as address, per active type. */
export async function saveAttributes(
  personId: string,
  attributeTypes: PersonAttributeType[],
  attributes: AttributeDraft[],
): Promise<{ attributes: AttributeDraft[]; failures: string[] }> {
  const { createAttribute, updateAttribute } = usePersonsStore.getState();
  const failures: string[] = [];
  let result = attributes;

  for (const attr of attributes) {
    const type = attributeTypes.find((t) => t.id === attr.attributeTypeId);
    if (!type) continue;
    if (attr.attributeId === null) {
      if (!attr.value.trim()) continue;
      const res = await createAttribute(personId, {
        attribute_type: type.name,
        value: attr.value.trim(),
      });
      if (!res.ok) {
        failures.push(`${type.name}: ${res.error}`);
        toast.error(`Couldn't save ${type.name}`, {
          description: res.error,
          duration: 8000,
        });
      } else {
        result = result.map((a) =>
          a.attributeTypeId === attr.attributeTypeId
            ? { ...a, attributeId: res.data.id, savedValue: attr.value.trim() }
            : a,
        );
      }
    } else if (attr.value.trim() !== (attr.savedValue ?? "")) {
      const res = await updateAttribute(personId, attr.attributeId, {
        value: attr.value.trim(),
      });
      if (!res.ok) {
        failures.push(`${type.name}: ${res.error}`);
        toast.error(`Couldn't save ${type.name}`, {
          description: res.error,
          duration: 8000,
        });
      } else {
        result = result.map((a) =>
          a.attributeTypeId === attr.attributeTypeId
            ? { ...a, savedValue: attr.value.trim() }
            : a,
        );
      }
    }
  }

  return { attributes: result, failures };
}
