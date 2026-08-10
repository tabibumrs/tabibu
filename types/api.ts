/**
 * Mirrors the backend's generic list-response envelope
 * (`pkg/listquery.Page[T]` in tabibu-server/design.md §21) — every `List*`
 * endpoint returns this shape, never a bare array. `options` is
 * self-describing on purpose (current page/total plus what sort/filter
 * fields this endpoint supports), even before any screen has pagination UI
 * built for it — see design.md's "List response envelope" section.
 */
export interface ListMeta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
  resource_table?: string;
}

export interface SortOption {
  field: string;
  label: string;
  type?: string;
}

export interface FilterOption {
  field: string;
  type: string;
  label: string;
  enum_name?: string;
}

/** Declares one bulk-resolvable "?include=" a list endpoint supports —
 * mirrors FilterOption/SortOption's own discovery role, just for the
 * optional per-row extra data described in ListResponse.included below. */
export interface IncludeOption {
  name: string;
  label: string;
}

export interface ListOptions {
  meta: ListMeta;
  sort_fields?: SortOption[];
  filters?: FilterOption[];
  includes?: IncludeOption[];
}

/** Bulk-resolved "?include=" data, present only when requested — keyed by
 * include name, then by record id (e.g. `included.active_visit[patientId]`).
 * Deliberately untyped values (`unknown`) since the shape varies per
 * include name; a caller narrows/casts at the point of use. Never merged
 * into `data` itself. */
export type Included = Record<string, Record<string, unknown>>;

export interface ListResponse<T> {
  data: T[];
  options: ListOptions;
  included?: Included;
}

/**
 * Mirrors the backend's generic single-record envelope
 * (`pkg/listquery.Data[T]` — the `Get<X>` counterpart to `Page[T]` above).
 * `resource_table` is what per-record ACL actions (e.g. "restrict access")
 * key off — the same value the server's own `CanAccessResource` check uses.
 */
export interface DataMeta {
  resource_table?: string;
}

export interface DataResponse<T> {
  data: T;
  meta: DataMeta;
}
