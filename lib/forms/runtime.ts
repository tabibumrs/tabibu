import { router } from "expo-router";
import { getForm } from "@/lib/forms/registry";
import { focusedSheetHost, useUIStore } from "@/store/ui-store";
import type { FormContext } from "@/types/forms";

function encodeFormParams(
  formId: string,
  context: FormContext,
): Record<string, string> {
  const params: Record<string, string> = { formId };
  for (const [k, v] of Object.entries(context)) {
    if (v !== undefined) params[k] = v;
  }
  return params;
}

/**
 * The single calling-component API — open a form by id and hand it
 * whatever context it needs (e.g. patientId). The caller never knows or
 * cares whether it renders as a routed screen or a global sheet; that's
 * decided here from the form's own declared `presentation` — "sheet"
 * forms never navigate: they open as pages of the focused screen's global
 * sheet (components/sheets/pages/form-page.tsx), pushed onto it when a
 * sheet is already open there (a bill → Record payment, Back returns to
 * the bill), opened as the sheet otherwise. Everything else
 * (including an unregistered/unknown formId) pushes /new-form exactly as
 * before, still landing on the honest "Unknown form" fallback there.
 * `context` values round-trip through router params, so they're coerced
 * to strings the same way screen-filter-sheet.tsx's own apply() does.
 */
export const forms = {
  open(formId: string, context: FormContext = {}) {
    const definition = getForm(formId);
    if (definition?.presentation === "sheet") {
      const host = focusedSheetHost();
      if (!host) return;
      const store = useUIStore.getState();
      const depth = store.sheetStacks[host]?.length ?? 0;
      const params = { ...context, formId, formBase: String(depth + 1) };
      if (depth > 0) store.pushSheet(host, "form", params);
      else store.openSheet(host, "form", params);
      return;
    }
    router.push({
      pathname: "/new-form",
      params: encodeFormParams(formId, context),
    });
  },
};

/** The literal path string a draft's `screen` field should store — the
 * same {formId, ...context} shape forms.open() pushes, as a plain string
 * so a future Draft Inbox can `router.push(screen)` straight back into
 * this exact form instance. */
export function formScreenPath(formId: string, context: FormContext): string {
  const params = new URLSearchParams(encodeFormParams(formId, context));
  return `/new-form?${params.toString()}`;
}
