/** Mirrors `modules/concepts/models.ConceptSetMember` exactly — a read
 * projection (not a table mapping) returned by
 * `GET /concepts/sets/:uuid/members`, e.g. the "Vital Signs" set. Lets a
 * client discover what's currently recordable, with what units/ranges, at
 * request time instead of either side hardcoding the member list. */
export interface ConceptSetMember {
  uuid: string;
  name: string;
  datatype: string;
  units?: string;
  low_absolute?: number;
  low_critical?: number;
  low_normal?: number;
  hi_normal?: number;
  hi_critical?: number;
  hi_absolute?: number;
  allow_decimal: boolean;
  sort_weight: number;
}

/** Mirrors `modules/concepts/models.ConceptListItem` — one row of
 * `GET /concepts`, the concept-dictionary browse/search endpoint. Used for
 * live typeahead search (e.g. "Condition") over the whole dictionary,
 * unlike ConceptSetMember which is scoped to one curated set. */
export interface ConceptListItem {
  id: number;
  uuid: string;
  name: string;
  class_id: number;
  class_name: string;
  datatype_id: number;
  datatype: string;
  is_set: boolean;
  retired: boolean;
}

/** Mirrors `modules/concepts/models.ConceptClass` — a row of
 * `GET /concepts/classes`, used to resolve a class name (e.g. "Diagnosis")
 * to its id once, so a search can be scoped to it. */
export interface ConceptClass {
  id: number;
  name: string;
  description?: string;
  retired: boolean;
}
