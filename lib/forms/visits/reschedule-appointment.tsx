import { useMemo } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { registerForm } from "@/lib/forms/registry";
import { toast } from "@/components/ui/toast";
import { useVisitsStore } from "@/store/visits-store";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { FormDefinition, FormDraft } from "@/types/forms";
import { TIME_OPTIONS, combineDateTime, timeSlotOf, type DateValue } from "./appointment-time";

interface RescheduleDraft extends FormDraft, FormValues {
  date: DateValue;
  time: string;
}

function Fields({
  draft,
  setDraft,
}: {
  draft: RescheduleDraft;
  setDraft: (next: RescheduleDraft) => void;
}) {
  const fields: FieldConfig[] = useMemo(
    () => [
      { key: "date", label: "New date", type: "date", half: true, min: new Date(new Date().setHours(0, 0, 0, 0)) },
      { key: "time", label: "New time", type: "select", half: true, options: TIME_OPTIONS },
    ],
    [],
  );
  return (
    <FormBody
      fields={fields}
      values={draft}
      onFieldChange={(key, value) => setDraft({ ...draft, [key]: value })}
    />
  );
}

/** Move an appointment — `context.appointmentId` + its `scheduledAt`. */
const rescheduleForm: FormDefinition<RescheduleDraft> = {
  id: "visits.reschedule-appointment",
  version: 1,
  label: "Reschedule",
  presentation: "sheet",
  initialDraft: (context) =>
    ({
      step: 0,
      savedStep: -1,
      date: context?.scheduledAt ?? new Date().toISOString(),
      time: context?.scheduledAt ? timeSlotOf(context.scheduledAt) : "",
    }) as RescheduleDraft,
  steps: [
    {
      id: "fields",
      label: "Reschedule",
      Fields,
      save: async (draft, _setDraft, context) => {
        const id = Number(context.appointmentId);
        const scheduledAt = combineDateTime(draft.date, draft.time);
        if (!id || !scheduledAt) return { ok: false, draft, error: "Pick a new date and time." };
        const res = await useVisitsStore.getState().updateAppointment(id, { scheduled_at: scheduledAt });
        if (!res.ok) {
          toast.error("Couldn't reschedule", { description: res.error });
          return { ok: false, draft, error: res.error };
        }
        toast.success("Appointment moved");
        return { ok: true, draft };
      },
    },
  ],
};

registerForm(rescheduleForm);
