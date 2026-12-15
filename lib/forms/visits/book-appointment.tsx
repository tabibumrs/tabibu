import { useMemo } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { registerForm } from "@/lib/forms/registry";
import { toast } from "@/components/ui/toast";
import { useReferenceStore } from "@/store/reference-store";
import { useVisitsStore } from "@/store/visits-store";
import { searchPatients } from "@/lib/forms/billing/patient-search";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { FormContext, FormDefinition, FormDraft } from "@/types/forms";
import {
  DURATION_OPTIONS,
  TIME_OPTIONS,
  combineDateTime,
  type DateValue,
} from "./appointment-time";

interface BookAppointmentDraft extends FormDraft, FormValues {
  patient_id: string;
  patient_name: string;
  department_id: string;
  date: DateValue;
  time: string;
  duration_mins: string;
}

/**
 * Book an appointment — opened from the Appointments screen (pick the
 * patient here) or from a patient's chart (`context.patientId` fixes it).
 * A calendar slot press passes `date`/`time` so the form opens on it.
 */
function Fields({
  draft,
  setDraft,
  context,
}: {
  draft: BookAppointmentDraft;
  setDraft: (next: BookAppointmentDraft) => void;
  context: FormContext;
}) {
  const departments = useReferenceStore((s) => s.departments);
  const fixedPatient = !!context.patientId;

  const fields: FieldConfig[] = useMemo(
    () => [
      ...(fixedPatient
        ? []
        : [
            {
              key: "patient_id",
              label: "Patient",
              type: "async-select",
              half: false,
              placeholder: "Search patients…",
              onSearch: searchPatients,
              selectedLabel: draft.patient_name,
              onSelect: (value: string, label: string) =>
                setDraft({ ...draft, patient_id: value, patient_name: label }),
            } satisfies FieldConfig,
          ]),
      {
        key: "department_id",
        label: "Department",
        type: "select",
        placeholder: "Select…",
        half: false,
        options: departments
          .filter((d) => d.is_active && !d.retired)
          .map((d) => ({ label: d.name, value: String(d.id) })),
      },
      { key: "date", label: "Date", type: "date", half: true, min: new Date(new Date().setHours(0, 0, 0, 0)) },
      { key: "time", label: "Time", type: "select", half: true, placeholder: "Select…", options: TIME_OPTIONS },
      { key: "duration_mins", label: "Duration", type: "select", half: true, options: DURATION_OPTIONS },
    ],
    [departments, draft, setDraft, fixedPatient],
  );

  return (
    <FormBody
      fields={fields}
      values={draft}
      onFieldChange={(key, value) => setDraft({ ...draft, [key]: value })}
    />
  );
}

const bookAppointmentForm: FormDefinition<BookAppointmentDraft> = {
  id: "visits.book-appointment",
  version: 1,
  label: "Book Appointment",
  presentation: "screen",
  initialDraft: (context) =>
    ({
      step: 0,
      savedStep: -1,
      patient_id: context?.patientId ?? "",
      patient_name: context?.patientName ?? "",
      department_id: context?.departmentId ?? "",
      date: context?.date ?? new Date().toISOString(),
      time: context?.time ?? "",
      duration_mins: "30",
    }) as BookAppointmentDraft,
  steps: [
    {
      id: "fields",
      label: "Book Appointment",
      Fields,
      save: async (draft, _setDraft, context) => {
        const patientId = context.patientId ?? draft.patient_id;
        const scheduledAt = combineDateTime(draft.date, draft.time);
        if (!patientId || !draft.department_id || !scheduledAt) {
          return { ok: false, draft, error: "Choose a patient, department, date and time." };
        }
        const res = await useVisitsStore.getState().createAppointment({
          patient_id: patientId,
          department_id: Number(draft.department_id),
          scheduled_at: scheduledAt,
          duration_mins: Number(draft.duration_mins) || 30,
          booking_origin: "front_desk",
        });
        if (!res.ok) {
          toast.error("Couldn't book the appointment", { description: res.error, duration: 8000 });
          return { ok: false, draft, error: res.error };
        }
        toast.success("Appointment booked", {
          description: new Date(scheduledAt).toLocaleString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          }),
        });
        return { ok: true, draft };
      },
    },
  ],
};

registerForm(bookAppointmentForm);
