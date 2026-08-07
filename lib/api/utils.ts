import type { QueryParams } from "@/lib/api/http-client";

/** Pagination/sort keys `GET /patients` accepts alongside every filter
 * (`pkg/listquery.ParseParams` — shared by every list endpoint) — a
 * `fetchPatients` call carrying only these (or none at all) is still "the
 * global list", just paging/sorting through it; anything else present
 * means the caller scoped the query with a real filter. */
const PAGINATION_PARAM_KEYS = new Set(["page", "per_page", "sort", "order"]);

export function isGlobalListQuery(params: QueryParams | undefined): boolean {
  if (!params) return true;
  return Object.keys(params).every((k) => PAGINATION_PARAM_KEYS.has(k));
}
