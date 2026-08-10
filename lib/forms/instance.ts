import type { FormContext } from "@/types/forms";

/**
 * Deterministic, not time-based — the same formId + context always
 * produces the same id, so `forms.open()` alone is enough to resume an
 * in-progress draft (via useDraft's own entryId lookup) with no separate
 * resume path or instanceId param needed.
 */
export function buildInstanceId(formId: string, context: FormContext): string {
  const parts = Object.keys(context)
    .filter((key) => {
      const value = context[key];
      return value !== undefined && value !== "";
    })
    .sort()
    .map((key) => `${key}=${context[key]}`);
  return [formId, ...parts].join(":");
}
