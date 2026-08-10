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
