import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { ScreenLayoutScrollView } from "@/components/screens/screen-layout-tabs";
import { AgendaItem } from "@/components/appointments/agenda-item";
import { Button } from "@/components/ui/button";
import { DataSkeletonRow } from "@/components/ui/data";
import { usePrivilege } from "@/hooks/use-privilege";
import { forms } from "@/lib/forms/runtime";
import { sheets } from "@/lib/sheets/runtime";
import { fullName } from "@/lib/format";
import { useReferenceStore } from "@/store/reference-store";
import { useVisitsStore } from "@/store/visits-store";
import type { Patient } from "@/types/patients";
import type { Appointment } from "@/types/visits";

/** The chart's Appointments tab — this patient's bookings, upcoming first,
 * then past; "Book appointment" opens the booking form with them fixed. */
export function AppointmentsTab({
  patient,
  onRegisterRefresh,
}: {
  patient: Patient;
  onRegisterRefresh?: (tabId: string, fn: () => Promise<void>) => void;
}) {
  const fetchAppointments = useVisitsStore((s) => s.fetchAppointments);
  const departments = useReferenceStore((s) => s.departments);
  const canBook = usePrivilege("visits:write");
  const [items, setItems] = useState<Appointment[] | null>(null);
  // Captured once per mount — "upcoming" vs "past" needn't tick live.
  const [now] = useState(() => Date.now());

  const load = useCallback(async () => {
    const res = await fetchAppointments({ patient_id: patient.id, per_page: 100, order: "desc" });
    if (res.ok) setItems(res.data.data);
  }, [fetchAppointments, patient.id]);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    onRegisterRefresh?.("appointments", load);
  });

  const upcoming = (items ?? [])
    .filter((a) => new Date(a.scheduled_at).getTime() >= now && a.status !== "cancelled")
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  const past = (items ?? []).filter((a) => !upcoming.includes(a));

  const group = (title: string, list: Appointment[]) =>
    list.length ? (
      <View className="gap-2">
        <Text className="text-lg font-semibold text-foreground">{title}</Text>
        {list.map((a) => (
          <View key={a.id} className="gap-1">
            <Text className="text-xs text-muted-foreground">
              {new Date(a.scheduled_at).toLocaleDateString(undefined, {
                weekday: "short",
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </Text>
            <AgendaItem
              appointment={a}
              patient={patient}
              department={departments.find((d) => d.id === a.department_id)?.name}
              onPress={() => sheets.open("visits.appointment", { appointmentId: String(a.id) })}
            />
          </View>
        ))}
      </View>
    ) : null;

  return (
    <ScreenLayoutScrollView>
      <View className="gap-4 pb-8 pt-2">
        {canBook ? (
          <View className="flex-row">
            <Button
              variant="secondary"
              onPress={() =>
                forms.open("visits.book-appointment", {
                  patientId: patient.id,
                  patientName: fullName(patient.person.given_name, patient.person.family_name),
                })
              }
            >
              Book appointment
            </Button>
          </View>
        ) : null}
        {items == null ? (
          <>
            <DataSkeletonRow />
            <DataSkeletonRow />
          </>
        ) : items.length === 0 ? (
          <Text className="text-sm text-muted-foreground">No appointments booked.</Text>
        ) : (
          <>
            {group("Upcoming", upcoming)}
            {group("Past", past)}
          </>
        )}
      </View>
    </ScreenLayoutScrollView>
  );
}
