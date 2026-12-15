import { singleStepForm } from "@/lib/forms/single-step-form";
import { registerForm } from "@/lib/forms/registry";
import { toast } from "@/components/ui/toast";
import { useClinicalStore } from "@/store/clinical-store";
import { searchConcepts } from "./concept-search";
import type { FormValues } from "@/components/ui/dynamic-form";

/** Write a note, report or summary on a patient's chart —
 * `context.patientId`. The type is a concept (Discharge summary, Referral
 * letter, Radiology report…); attachments are added on the document
 * itself afterwards. */
export const createDocumentForm = singleStepForm<FormValues>({
  id: "clinical.create-document",
  version: 1,
  label: "New note or report",
  resolveFields: async () => [
    {
      key: "concept_type_uuid",
      label: "Type",
      type: "async-select",
      required: true,
      placeholder: "Search, e.g. discharge summary…",
      onSearch: (q: string) => searchConcepts(q),
    },
    { key: "title", label: "Title", placeholder: "Optional" },
    { key: "body", label: "Note", type: "textarea", required: true },
    { key: "recommendation", label: "Recommendation", type: "textarea" },
  ],
  submit: async (v, ctx) => {
    if (!ctx.patientId) return { ok: false, error: "Patient record not found." };
    if (!v.concept_type_uuid || !String(v.body ?? "").trim()) {
      return { ok: false, error: "Choose a type and write the note." };
    }
    const res = await useClinicalStore.getState().createDocument(ctx.patientId, {
      concept_type_uuid: String(v.concept_type_uuid),
      body: String(v.body),
      title: v.title ? String(v.title) : undefined,
      recommendation: v.recommendation ? String(v.recommendation) : undefined,
    });
    if (!res.ok) return res;
    toast.success("Saved to the chart");
    return { ok: true, data: null };
  },
});

registerForm(createDocumentForm);
