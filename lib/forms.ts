import type { SelectOption } from "@/components/ui/select";
import type { FieldOverrides, FormValues } from "@/components/ui/dynamic-form";
import type { QueryParams } from "@/lib/api/http-client";

/**
 * Title-cases a `snake_case` or `camelCase` key into a human label —
 * `"given_name"` → `"Given Name"`, `"birthdateEstimated"` → `"Birthdate
 * Estimated"`. Used as DynamicForm's default field label whenever a config
 * override doesn't supply one.
 */
export function formatLabel(key: string): string {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .trim()
    .split(/\s+/);
  return words
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Converts a raw backend enum's string values (from GET /enums, e.g.
 * `["cash","mpesa","private_insurance","sha"]`) into `<Select>`-ready
 * options, title-casing each value via formatLabel.
 *
 * Deliberately simple — no acronym dictionary, so `"sha"` becomes `"Sha"`
 * not `"SHA"`. A caller needing exact labels should pass hand-written
 * `options` instead of this helper.
 */
export function enumOptions(values: string[]): SelectOption[] {
  return values.map((value) => ({ label: formatLabel(value), value }));
}

/**
 * Strips keys whose value is `""` from a flat request object before it
 * goes over the wire. DynamicForm model-mode objects are always
 * fully-populated (empty string, not `undefined`) so type inference never
 * hits its "cannot infer from undefined" gap — but several backend enum
 * fields (`blood_group`, `payment_type`, ...) have a custom JSON
 * unmarshaler that *rejects* an explicit `""` (only an absent key or
 * `null` leaves the field unset); this closes that gap at the API-call
 * boundary rather than each screen having to remember to.
 */
export function stripBlank<T extends object>(obj: T): Partial<T> {
  const result: Partial<T> = {};
  const record = obj as Record<string, unknown>;
  for (const key of Object.keys(record) as (keyof T)[]) {
    if (record[key as string] !== "") result[key] = record[key as string] as T[keyof T];
  }
  return result;
}

/**
 * Compares two same-shaped objects key-by-key and returns only the keys of
 * `next` whose value differs from `prev`'s — for building a PATCH-style
 * update body once a record already exists server-side, so an unchanged
 * field (e.g. `email`) is never re-sent and can't trip a uniqueness check
 * it never actually violated. Shallow `!==` comparison, which is exactly
 * right for DynamicForm's flat model objects.
 */
export function diff<T extends object>(prev: T, next: T): Partial<T> {
  const result: Partial<T> = {};
  const prevRecord = prev as Record<string, unknown>;
  const nextRecord = next as Record<string, unknown>;
  for (const key of Object.keys(nextRecord) as (keyof T)[]) {
    if (nextRecord[key as string] !== prevRecord[key as string]) {
      result[key] = nextRecord[key as string] as T[keyof T];
    }
  }
  return result;
}

/**
 * Converts DynamicForm draft values into QueryParams for a list-filter
 * request. DynamicForm's "date" field type produces a Date object, which
 * QueryParams/buildQueryString doesn't know how to stringify — convert to
 * an ISO date string here. buildQueryString already drops undefined/""
 * keys on its own, so blanks need no extra handling. Shared by anything
 * that writes into ScreenLayoutContextValue's filterValues — the filter
 * sheet's own Apply button, and the search takeover's auto-wired "query"
 * writes (see screen-header-row.tsx) — so both normalize the same way.
 */
export function toFilterQueryParams(values: FormValues): QueryParams {
  const params: QueryParams = {};
  for (const [key, value] of Object.entries(values)) {
    params[key] =
      value instanceof Date
        ? value.toISOString().slice(0, 10)
        : (value as string | number | boolean | undefined);
  }
  return params;
}

/**
 * Marks every field in a DynamicForm config as disabled — used once a
 * step/section's data has already been saved to the backend, so re-visiting
 * it (e.g. via a wizard's Back button) never re-fires a create call.
 * Reusable by any DynamicForm-driven multi-step flow, not just registration.
 */
export function withDisabled<T extends object>(
  config: FieldOverrides<T>,
  disabled: boolean,
): FieldOverrides<T> {
  if (!disabled) return config;
  const out: FieldOverrides<T> = {};
  for (const key of Object.keys(config) as (keyof T)[]) {
    out[key] = { ...config[key], disabled: true };
  }
  return out;
}
