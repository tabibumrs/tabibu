import { singleStepForm } from "@/lib/forms/single-step-form";
import { registerForm } from "@/lib/forms/registry";
import { enumOptions, stripBlank } from "@/lib/forms";
import { toast } from "@/components/ui/toast";
import { getSessionClient } from "@/lib/api/session-client";
import {
  createReference,
  updateReference,
  type ReferenceKind,
} from "@/lib/api/reference";
import { SDKError } from "@/lib/api/http-client";
import { useReferenceStore } from "@/store/reference-store";
import { useSessionStore } from "@/store/session-store";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";

function client() {
  const { activeProfileId, profiles } = useSessionStore.getState();
  const profile = profiles.find((p) => p.id === activeProfileId);
  if (!profile) throw new SDKError("No active profile", null);
  return getSessionClient(profile.backendUrl, {
    getAuthToken: () => useSessionStore.getState().activeToken,
  });
}

const LABELS: Record<ReferenceKind, string> = {
  "encounter-types": "Encounter type",
  "encounter-roles": "Encounter role",
  "attribute-types": "Person attribute",
  "relationship-types": "Relationship type",
};

function fieldsFor(kind: ReferenceKind): FieldConfig[] {
  switch (kind) {
    case "encounter-types":
      return [
        { key: "name", label: "Name", required: true, placeholder: "e.g. Doctor Consultation" },
        { key: "description", label: "Description", type: "textarea" },
      ];
    case "encounter-roles":
      return [{ key: "name", label: "Name", required: true, placeholder: "e.g. Attending Clinician" }];
    case "attribute-types":
      return [
        { key: "name", label: "Name", required: true, placeholder: "e.g. Occupation" },
        {
          key: "datatype",
          label: "Kind of value",
          type: "select",
          half: true,
          options: enumOptions(useReferenceStore.getState().enums.attr_datatype ?? []),
        },
        { key: "sort_weight", label: "Order", type: "number", half: true },
        { key: "description", label: "Description", type: "textarea" },
      ];
    case "relationship-types":
      return [
        { key: "a_is_to_b", label: "A is to B", half: true, required: true, placeholder: "e.g. Parent" },
        { key: "b_is_to_a", label: "B is to A", half: true, required: true, placeholder: "e.g. Child" },
        { key: "description", label: "Description", type: "textarea" },
      ];
  }
}

/** Create or edit one piece of reference data — `context.kind` picks which
 * (ReferenceKind), `context.id` edits; `context.values` (JSON) prefills. */
registerForm(
  singleStepForm<FormValues>({
    id: "admin.reference",
    version: 1,
    label: "Reference data",
    presentation: "sheet",
    describeContext: (ctx) => LABELS[ctx.kind as ReferenceKind] ?? "Reference data",
    initialValues: (ctx) => {
      try {
        return ctx.values ? (JSON.parse(ctx.values) as FormValues) : {};
      } catch {
        return {};
      }
    },
    resolveFields: async (ctx) => fieldsFor(ctx.kind as ReferenceKind),
    submit: async (v, ctx) => {
      const kind = ctx.kind as ReferenceKind;
      const body = stripBlank({
        ...v,
        sort_weight: v.sort_weight != null && v.sort_weight !== "" ? Number(v.sort_weight) : undefined,
      }) as Record<string, unknown>;
      try {
        if (ctx.id) await updateReference(client(), kind, Number(ctx.id), body);
        else await createReference(client(), kind, body);
      } catch (err) {
        return { ok: false, error: err instanceof SDKError ? err.message : "Something went wrong." };
      }
      void useReferenceStore.getState().fetchAll();
      toast.success(`${LABELS[kind]} ${ctx.id ? "updated" : "added"}`);
      return { ok: true, data: null };
    },
  }),
);
