import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Avatar } from "@/components/ui/avatar";
import { DetailHero } from "@/components/ui/detail-hero";
import { DynamicForm } from "@/components/ui/dynamic-form";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { usePrivilege } from "@/hooks/use-privilege";
import { fullName } from "@/lib/format";
import { forms } from "@/lib/forms/runtime";
import { nav } from "@/lib/navigation";
import { registerSheet, type SheetPageProps } from "@/lib/sheets/registry";
import { usePatientsStore } from "@/store/patients-store";
import { useReferenceStore } from "@/store/reference-store";
import { useVisitsStore } from "@/store/visits-store";
import type { Patient } from "@/types/patients";
import type { Appointment } from "@/types/visits";
import { useSheetChrome } from "../sheet-context";

/**
 * An appointment in the global sheet — the Appointments screen's tap
 * target. The one primary action is Check in (opens the visit); reschedule
 * and cancel sit in the menu. The patient in the hero pushes their chart.
 */
function AppointmentSheetPage({ params }: SheetPageProps<{ appointmentId?: string }>) {
  const id = Number(params.appointmentId);
  const cached = useVisitsStore((s) => {
    for (const entry of Object.values(s.appointmentLists)) {
      const hit = entry.data.find((a) => a.id === id);
      if (hit) return hit;
    }
    return undefined;
  });
  const cachedPatient = useVisitsStore((s) =>
    cached ? s.appointmentPatients[cached.patient_id] : undefined,
  );
  const [appointment, setAppointment] = useState<Appointment | undefined>(cached);
  const [patient, setPatient] = useState<Patient | undefined>(cachedPatient);
  const departments = useReferenceStore((s) => s.departments);
  const canWrite = usePrivilege("visits:write");

  const reload = useCallback(async () => {
    if (!id) return;
    const res = await useVisitsStore.getState().getAppointment(id);
    if (res.ok) {
      setAppointment(res.data);
      const p = await usePatientsStore.getState().getPatient(res.data.patient_id);
      if (p.ok) setPatient(p.data);
    }
  }, [id]);

  useEffect(() => {
    if (cached) setAppointment(cached);
  }, [cached]);
  useEffect(() => {
    if (!cachedPatient) void reload();
  }, [cachedPatient, reload]);

  const open = appointment && (appointment.status === "scheduled" || appointment.status === "rescheduled");

  async function checkIn() {
    if (!appointment) return;
    const res = await useVisitsStore.getState().checkInAppointment(appointment.id);
    if (!res.ok) {
      toast.error("Couldn't check in", { description: res.error });
      return;
    }
    setAppointment(res.data.appointment);
    toast.success("Checked in", { description: "The visit is open." });
  }

  async function close(status: "cancelled" | "completed") {
    if (!appointment) return;
    const res = await useVisitsStore.getState().updateAppointment(appointment.id, { status });
    if (!res.ok) {
      toast.error("Couldn't update the appointment", { description: res.error });
      return;
    }
    setAppointment(res.data);
    toast.success(status === "cancelled" ? "Appointment cancelled" : "Marked completed");
  }

  useSheetChrome({
    actions:
      canWrite && open
        ? [{ key: "checkin", label: "Check in", icon: "checkmark.circle", primary: true, onPress: checkIn }]
        : undefined,
    menu: [
      ...(canWrite && open
        ? [
            {
              key: "reschedule",
              label: "Reschedule",
              icon: "calendar" as const,
              onSelect: () =>
                forms.open("visits.reschedule-appointment", {
                  appointmentId: String(appointment!.id),
                  scheduledAt: appointment!.scheduled_at,
                }),
            },
          ]
        : []),
      ...(canWrite && appointment?.status === "ongoing"
        ? [{ key: "complete", label: "Mark completed", icon: "checkmark" as const, onSelect: () => close("completed") }]
        : []),
      {
        key: "patient",
        label: "Open patient",
        icon: "person.crop.circle",
        disabled: !appointment,
        onSelect: () => appointment && nav.patient(appointment.patient_id),
      },
      ...(canWrite && open
        ? [
            {
              key: "cancel",
              label: "Cancel appointment",
              icon: "xmark.circle" as const,
              destructive: true,
              onSelect: () => close("cancelled"),
            },
          ]
        : []),
    ],
  });


  const values = appointment
    ? {
        department: departments.find((d) => d.id === appointment.department_id)?.name ?? "—",
        duration: `${appointment.duration_mins} min`,
        booked: appointment.created_at,
        origin: appointment.booking_origin ? appointment.booking_origin.replace(/_/g, " ") : "—",
      }
    : {};

  const person = patient?.person;
  const at = appointment ? new Date(appointment.scheduled_at) : null;

  return (
    <View className="gap-4 px-4 pb-6">
      {appointment && at ? (
        <>
          <DetailHero
            media={
              <Avatar
                given={person?.given_name}
                family={person?.family_name}
                photoUrl={person?.photo_url}
                size={72}
              />
            }
            title={person ? fullName(person.given_name, person.family_name) : "Patient"}
            onTitlePress={() => nav.patient(appointment.patient_id)}
            value={at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
            caption={at.toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
            status={appointment.status}
          />
          <DynamicForm
            readOnly
            values={values}
            fields={[
              { key: "department", label: "Department", section: "where" },
              { key: "duration", label: "Duration", section: "where" },
              { key: "booked", label: "Booked", section: "meta", format: "datetime" },
              { key: "origin", label: "Booked via", section: "meta" },
            ]}
          />
        </>
      ) : (
        <View className="items-center gap-3 pt-4">
          <Skeleton className="h-18 w-18 rounded-full" />
          <Skeleton className="h-4 w-36 rounded-full" />
          <Skeleton className="h-12 w-40 rounded-2xl" />
          <Skeleton className="mt-6 h-32 w-full rounded-3xl" />
        </View>
      )}
    </View>
  );
}

registerSheet({ id: "visits.appointment", Page: AppointmentSheetPage });
