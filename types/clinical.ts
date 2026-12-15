/** Mirrors `modules/clinical/models.VitalObs` — one recorded vital, keyed
 * by concept rather than a named field (concept-driven per the patient
 * journey doc: vitals are whatever's currently a member of the "Vital
 * Signs" concept set, not a fixed column list). */
export interface VitalObservation {
  concept_uuid: string;
  name: string;
  value_numeric: number;
  units?: string;
  reference_range?: string;
  interpretation?: string;
  is_critical: boolean;
  comment?: string;
}

/** Mirrors `modules/clinical/models.PatientVitalsEntry` — GET /vitals's
 * per-row shape (one row per recorded vitals-taking event/obs-group). */
export interface VitalsEntry {
  obs_group_id: number;
  patient_id: string;
  encounter_id?: number;
  obs_datetime: string;
  comment?: string;
  vitals: VitalObservation[];
}

/** POST /encounters/:id/vitals body entry — mirrors
 * `modules/clinical/models.ObservationEntry`. No named per-vital fields —
 * concept-driven, like `VitalObservation` above. */
export interface ObservationEntry {
  concept_uuid: string;
  value: number;
  comment?: string;
}

/** POST /encounters/:id/vitals body — mirrors `models.RecordVitalsRequest`.
 * `comment` here is an overall handoff note for the whole vitals-taking
 * event, not tied to any single observation (see each ObservationEntry's
 * own optional `comment` for that). */
export interface RecordVitalsRequest {
  observations: ObservationEntry[];
  comment?: string;
}

/** POST /encounters/:id/vitals response — mirrors `models.VitalsResult`. */
export interface VitalsResult {
  obs_group_id: number;
  comment?: string;
  vitals: VitalObservation[];
}

/** POST /patients/:id/allergies body — mirrors
 * `modules/clinical/models.RecordAllergyRequest`. Exactly one of
 * `allergen_concept_uuid`/`allergen_non_coded` must be set (enforced by the
 * form, mirroring the backend's own check) — the same coded-or-free-text
 * pair applies to the reaction, but neither half of it is required. */
export interface RecordAllergyRequest {
  category: string;
  allergen_concept_uuid?: string;
  allergen_non_coded?: string;
  reaction_concept_uuid?: string;
  reaction_non_coded?: string;
  severity?: string;
  onset_date?: string;
  comment?: string;
  encounter_id?: number;
}

/** PUT /allergies/:id body — mirrors `models.UpdateAllergyRequest`
 * (PATCH-style). Reclassifying the allergen/reaction/category isn't
 * supported — only clinical status, severity, and comment change after the
 * fact. */
export interface UpdateAllergyRequest {
  clinical_status?: string;
  severity?: string;
  comment?: string;
}

/** GET /patients/:id/allergies row, and the response of POST
 * /patients/:id/allergies and PUT /allergies/:id — mirrors
 * `models.AllergyEntry`, concept fields already resolved to names. */
export interface AllergyEntry {
  id: number;
  patient_id: string;
  category: string;
  clinical_status: string;
  created_at: string;
  encounter_id?: number;
  allergen_concept_uuid?: string;
  allergen_name?: string;
  allergen_non_coded?: string;
  reaction_concept_uuid?: string;
  reaction_name?: string;
  reaction_non_coded?: string;
  severity?: string;
  onset_date?: string;
  comment?: string;
  created_by?: string;
}

/** POST /patients/:id/conditions body — mirrors
 * `modules/clinical/models.CreatePatientConditionRequest`. Exactly one of
 * `condition_concept_uuid`/`condition_non_coded` must be set (enforced by
 * the form, mirroring the backend's own check), same coded-or-free-text
 * pair as allergies' allergen. */
export interface CreatePatientConditionRequest {
  condition_concept_uuid?: string;
  condition_non_coded?: string;
  category_concept_uuid?: string;
  category_non_coded?: string;
  clinical_status?: string;
  laterality?: string;
  severity?: string;
  onset_date?: string;
  additional_detail?: string;
  encounter_id?: number;
}

/** PUT /conditions/:id body — mirrors `models.UpdatePatientConditionRequest`
 * (PATCH-style). Reclassifying the condition/category/laterality isn't
 * supported — only clinical status, end date, and additional detail change
 * after the fact. */
export interface UpdatePatientConditionRequest {
  clinical_status?: string;
  end_date?: string;
  additional_detail?: string;
}

/** GET /patients/:id/conditions row, and the response of POST
 * /patients/:id/conditions and PUT /conditions/:id — mirrors
 * `models.PatientConditionEntry`, the condition concept already resolved to
 * a name. */
export interface PatientConditionEntry {
  id: number;
  patient_id: string;
  encounter_id?: number;
  condition_concept_uuid?: string;
  condition_name?: string;
  condition_non_coded?: string;
  category_concept_uuid?: string;
  category_name?: string;
  category_non_coded?: string;
  clinical_status: string;
  laterality: string;
  severity?: string;
  onset_date?: string;
  end_date?: string;
  additional_detail?: string;
  created_at: string;
  created_by?: string;
}

export type DocumentStatus = "preliminary" | "final" | "amended" | "cancelled";

/** Mirrors `clinical/models.ClinicalDocumentEntry` — a report, note or
 * summary on the patient's chart; its type is a concept (resolved name
 * included). Attachments live in the files store
 * (resource_table "clinical_documents", kind "attachment"). */
export interface ClinicalDocumentEntry {
  id: number;
  patient_id: string;
  encounter_id?: number;
  order_id?: number;
  department_id?: number;
  author_id: string;
  concept_type_uuid: string;
  concept_type_name?: string;
  title?: string;
  body: string;
  recommendation?: string;
  status: DocumentStatus;
  created_at: string;
  updated_at?: string;
}

export interface CreateClinicalDocumentRequest {
  concept_type_uuid: string;
  body: string;
  title?: string;
  recommendation?: string;
  encounter_id?: number;
  department_id?: number;
}

export interface UpdateClinicalDocumentRequest {
  title?: string;
  body?: string;
  recommendation?: string;
  status?: DocumentStatus;
}
