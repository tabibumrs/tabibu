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
