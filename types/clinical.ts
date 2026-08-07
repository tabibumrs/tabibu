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
