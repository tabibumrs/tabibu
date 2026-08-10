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
