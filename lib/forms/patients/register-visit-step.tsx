import { useMemo } from "react";
import { DynamicForm, type FieldOverrides } from "@/components/ui/dynamic-form";
import { toast } from "@/components/ui/toast";
import { diff, enumOptions, stripBlank } from "@/lib/forms";
import { usePatientsStore } from "@/store/patients-store";
import { useReferenceStore } from "@/store/reference-store";
import { useVisitsStore } from "@/store/visits-store";
import type { FormStep } from "@/types/forms";
import type { CreateQueueEntryRequest } from "@/types/patients";
import type { CreateVisitRequest } from "@/types/visits";
import type { RegistrationDraftData, VisitStepDraft } from "./register-types";

function Fields({
  draft,
  setDraft,
}: {
  draft: RegistrationDraftData;
  setDraft: (next: RegistrationDraftData) => void;
}) {
  const visitTypes = useReferenceStore((s) => s.visitTypes);
  const departments = useReferenceStore((s) => s.departments);
  const enums = useReferenceStore((s) => s.enums);

  const visitConfig: FieldOverrides<VisitStepDraft> = useMemo(
    () => ({
      visit_type_id: {
        label: "Visit type",
        type: "select",
        placeholder: "Outpatient (default)",
        half: true,
        defaultMatch: "outpatient",
        options: visitTypes.map((vt) => ({
          label: vt.name,
          value: String(vt.id),
        })),
      },
      department_id: {
        label: "Department",
        type: "select",
        placeholder: "Select…",
        half: true,
        options: departments.map((d) => ({
          label: d.name,
          value: String(d.id),
        })),
      },
      payment_type: {
        label: "Payment method",
        type: "select",
        placeholder: "Select…",
        half: true,
        options: enumOptions(enums.payment_type ?? []),
      },
      priority: {
        label: "Triage priority",
        type: "toggle-group",
        options: [
          { label: "Not urgent", value: "not_urgent" },
          { label: "Urgent", value: "urgent" },
          { label: "Emergency", value: "emergency" },
        ],
      },
    }),
    [visitTypes, departments, enums],
  );

  return (
    <DynamicForm<VisitStepDraft>
      model={draft.visitStep}
      config={visitConfig}
      onChange={(visitStep: VisitStepDraft) => setDraft({ ...draft, visitStep })}
    />
  );
}

function validate(draft: RegistrationDraftData): string | null {
  if (!draft.patient) return "Patient record not found — go back and try again.";
  return null;
}

async function save(
  draft: RegistrationDraftData,
  setDraft: (next: RegistrationDraftData) => void,
) {
  const patient = draft.patient;
  if (!patient) {
    return {
      ok: false as const,
      draft,
      error: "Patient record not found — go back and try again.",
    };
  }

  const { createVisit, updateVisit } = useVisitsStore.getState();
  const { createQueueEntry, updateQueueEntry } = usePatientsStore.getState();

  // One department choice routes both the visit and the queue entry — the
  // user is never asked twice for the same thing.
  const departmentId = Number(draft.visitStep.department_id) || undefined;

  // Visit — create if new, PUT-a-diff if a previous attempt already got
  // this far (e.g. the queue call failed last time and the user retried).
  // Required: a hard stop on failure, nothing downstream can proceed
  // without a visit id.
  let createdVisit = draft.createdVisit;
  let visitSaved = draft.visitSaved;
  const visitBody: Omit<CreateVisitRequest, "patient_id"> = {
    visit_type_id: Number(draft.visitStep.visit_type_id) || 0,
    payment_type: draft.visitStep.payment_type,
    department_id: departmentId,
  };
  if (!createdVisit) {
    const body = stripBlank({
      patient_id: patient.id,
      ...visitBody,
    }) as CreateVisitRequest;
    const res = await createVisit(body);
    if (!res.ok) {
      toast.error("Couldn't start the visit", {
        description: res.error,
        duration: 8000,
      });
      return { ok: false as const, draft, error: res.error };
    }
    createdVisit = res.data;
    visitSaved = visitBody;
  } else {
    const changed = visitSaved ? diff(visitSaved, visitBody) : visitBody;
    if (Object.keys(changed).length > 0) {
      const res = await updateVisit(createdVisit.id, stripBlank(changed));
      if (!res.ok) {
        toast.error("Couldn't update the visit", {
          description: res.error,
          duration: 8000,
        });
        return { ok: false as const, draft, error: res.error };
      }
      createdVisit = res.data;
      visitSaved = visitBody;
    }
  }
  // Persist progress so far before the queue call — if that one fails, a
  // retry must not re-POST (or re-diff-PUT) the visit that already saved.
  const next: RegistrationDraftData = { ...draft, createdVisit, visitSaved };
  setDraft(next);

  // Queue entry — same create-or-diff-update split. Also required.
  let createdQueueEntry = draft.createdQueueEntry;
  let queueSaved = draft.queueSaved;
  const queueBody: Omit<CreateQueueEntryRequest, "visit_id" | "service"> = {
    priority: draft.visitStep.priority,
    department_id: departmentId,
  };
  if (!createdQueueEntry) {
    const res = await createQueueEntry(patient.id, {
      visit_id: createdVisit.id,
      service: "triage",
      ...queueBody,
    });
    if (!res.ok) {
      toast.error("Couldn't add the patient to the queue", {
        description: res.error,
        duration: 8000,
      });
      return { ok: false as const, draft: next, error: res.error };
    }
    createdQueueEntry = res.data;
    queueSaved = queueBody;
  } else {
    const changed = queueSaved ? diff(queueSaved, queueBody) : queueBody;
    if (Object.keys(changed).length > 0) {
      const res = await updateQueueEntry(
        patient.id,
        createdQueueEntry.id,
        changed,
      );
      if (!res.ok) {
        toast.error("Couldn't update the queue entry", {
          description: res.error,
          duration: 8000,
        });
        return { ok: false as const, draft: next, error: res.error };
      }
      createdQueueEntry = res.data;
      queueSaved = queueBody;
    }
  }

  return {
    ok: true as const,
    draft: { ...next, createdQueueEntry, queueSaved },
  };
}

export const visitStep: FormStep<RegistrationDraftData> = {
  id: "visit",
  label: "Visit & queue",
  Fields,
  validate,
  save,
};
