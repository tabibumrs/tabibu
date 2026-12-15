/** Mirrors the backend's generic list-response envelope
 * (`pkg/listquery.Page[T]`, tabibu-server/design.md §21) — every `List*` endpoint returns
 * this shape (see `ListResponse<T>` below), never a bare array; `options`
 * self-describes sort/filter support even before a screen has pagination
 * UI for it. */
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

/** Bulk-resolved "?include=" data, keyed by include name then record id
 * (e.g. `included.active_visit[patientId]`). Values are `unknown` since
 * shape varies per include; never merged into `data`. */
export type Included = Record<string, Record<string, unknown>>;

export interface ListResponse<T> {
  data: T[];
  options: ListOptions;
  included?: Included;
}

/** Mirrors the backend's generic single-record envelope (`pkg/listquery.
 * Data[T]`, the `Get<X>` counterpart to `Page[T]` above). `resource_table`
 * is what per-record ACL checks key off, matching the server's own
 * `CanAccessResource`. */
export interface DataMeta {
  resource_table?: string;
}

export interface DataResponse<T> {
  data: T;
  meta: DataMeta;
}
