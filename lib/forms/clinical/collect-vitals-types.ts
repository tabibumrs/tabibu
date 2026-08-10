import type { FormDraft } from "@/types/forms";
import type { Encounter } from "@/types/visits";

export interface EncounterStepDraft {
  /** Stringified EncounterType.id — "" means "use the backend's default
   * (seeded 'Triage' type)". */
  encounter_type_id: string;
  department_id: string;
}

export interface CollectVitalsDraft extends FormDraft {
  encounterStep: EncounterStepDraft;
  createdEncounter: Encounter | null;
  /** Keyed by concept uuid — raw values from DynamicForm's number fields
   * (FormBody's fields-mode values are untyped, `Record<string, unknown>`),
   * coerced with `Number(...)` only at submit time. A blank/unset entry
   * means "not measured", not "measured as 0". */
  vitals: Record<string, unknown>;
}

export const DEFAULT_COLLECT_VITALS_DRAFT: CollectVitalsDraft = {
  step: 0,
  savedStep: -1,
  encounterStep: { encounter_type_id: "", department_id: "" },
  createdEncounter: null,
  vitals: {},
};
