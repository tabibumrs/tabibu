import type { QueryParams } from "@/lib/api/http-client";

/** Params that only reshape a list response (pagination, sorting,
 * `?include=`) rather than changing which records match — shared by every
 * list endpoint (`pkg/listquery.ParseParams`). Excluded from
 * `coreParamsKey` below so switching page/per_page/sort/include never
 * fragments the cache into a new entry. */
const SHAPE_PARAM_KEYS = new Set(["page", "per_page", "sort", "order", "include"]);

/** Canonical cache key for a `fetchPatients(...)`-style call — identifies
 * *which records* the query selects, ignoring params that only reshape the
 * response. Two calls with the same filters but different
 * page/per_page/sort/include collapse into the same key, so a keyed cache
 * built from this stays bounded by distinct filter combinations actually
 * visited, not the full params cross-product. JSON.stringify (not a
 * "k=v&k=v" join) avoids a free-text filter value containing "&"/"="
 * colliding with a different key/value pair. */
export function coreParamsKey(params?: QueryParams): string {
  const entries = Object.entries(params ?? {})
    .filter(([k, v]) => !SHAPE_PARAM_KEYS.has(k) && v !== undefined && v !== "")
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(entries);
}

/** The cache key for "no filters at all" — whatever wants the full,
 * unfiltered registry reads this key. */
export const GLOBAL_LIST_KEY = coreParamsKey(undefined);

/**
 * Canonical identity of a *whole* params object — every key, including the
 * shape params `coreParamsKey` deliberately drops (sort/order still change
 * what a list shows). For effect dependencies: two objects with the same
 * values produce the same string, so a fetch effect keyed on this doesn't
 * re-run just because a params object was rebuilt with identical contents
 * (e.g. a tab switch re-seeding a tab's preset filters). Values are
 * stringified so `3` and `"3"` (preset vs. URL param) count as the same.
 */
export function paramsKey(params?: QueryParams): string {
  const entries = Object.entries(params ?? {})
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => [k, String(v)] as const)
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(entries);
}
