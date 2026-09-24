import { useEffect, useState } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { FullScreenLoader } from "@/components/shared/full-screen-loader";
import { toast } from "@/components/ui/toast";
import type { FieldConfig } from "@/components/ui/dynamic-form";
import { useClinicalStore } from "@/store/clinical-store";
import { useConceptsStore } from "@/store/concepts-store";
import type { FormStep } from "@/types/forms";
import type { ConceptSetMember } from "@/types/concepts";
import type { ObservationEntry } from "@/types/clinical";
import type { CollectVitalsDraft } from "./collect-vitals-types";

/** The "Vital Signs" ConvSet — the one hardcoded concept reference this
 * feature needs, mirroring the backend's own
 * modules/clinical/models.ConceptUUIDVitalSignsSet. Every individual vital
 * inside it is pure data, discoverable via GET /concepts/sets/:uuid/members
 * — a hospital adding a vital it needs later is a data change, not a
 * frontend redeploy. */
const VITAL_SIGNS_SET_UUID = "1114AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

function toFieldConfig(member: ConceptSetMember): FieldConfig {
  return {
    key: member.uuid,
    label: member.name,
    type: "number",
    unit: member.units,
    min: member.low_absolute,
    max: member.hi_absolute,
    step: member.allow_decimal ? 0.1 : 1,
    half: false,
  };
}

function Fields({
  draft,
  setDraft,
}: {
  draft: CollectVitalsDraft;
  setDraft: (next: CollectVitalsDraft) => void;
}) {
  const [fields, setFields] = useState<FieldConfig[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    useConceptsStore
      .getState()
      .listConceptSetMembers(VITAL_SIGNS_SET_UUID, { per_page: 100 })
      .then((res) => {
        if (cancelled) return;
        if (!res.ok) {
          toast.error("Couldn't load vitals fields", {
            description: res.error,
          });
          setFields([]);
          return;
        }
        setFields(res.data.data.map(toFieldConfig));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!fields) return <FullScreenLoader />;
  return (
    <FormBody
      fields={fields}
      values={draft.vitals}
      onFieldChange={(key, value) =>
        setDraft({ ...draft, vitals: { ...draft.vitals, [key]: value } })
      }
    />
  );
}

function validate(draft: CollectVitalsDraft): string | null {
  if (!draft.createdEncounter)
    return "Encounter not found — go back and try again.";
  return null;
}

async function save(draft: CollectVitalsDraft) {
  const encounterId = draft.createdEncounter?.id;
  if (!encounterId) {
    return {
      ok: false as const,
      draft,
      error: "Encounter not found — go back and try again.",
    };
  }

  const observations: ObservationEntry[] = Object.entries(draft.vitals)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([concept_uuid, v]) => ({ concept_uuid, value: Number(v) }));

  if (observations.length === 0) {
    return { ok: false as const, draft, error: "Record at least one vital." };
  }

  const res = await useClinicalStore
    .getState()
    .recordVitals(encounterId, { observations });
  if (!res.ok) {
    toast.error("Couldn't record vitals", {
      description: res.error,
      duration: 8000,
    });
    return { ok: false as const, draft, error: res.error };
  }

  return { ok: true as const, draft };
}

export const vitalsStep: FormStep<CollectVitalsDraft> = {
  id: "vitals",
  label: "Vitals",
  Fields,
  validate,
  save,
};
