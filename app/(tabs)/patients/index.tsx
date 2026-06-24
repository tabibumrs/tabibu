import { useMemo, useState } from "react";
import { View, Text } from "react-native";
import { router } from "expo-router";
import {
  ScreenLayout,
  useScreenLayout,
} from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import {
  FilterPills,
  type FilterPillOption,
} from "@/components/ui/filter-pills";
import { Button } from "@/components/ui/button";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { PatientRow } from "@/components/clinic/patient-row";
import { QueueRow } from "@/components/clinic/queue-row";
import { PatientPicker } from "@/components/clinic/patient-picker";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useClinicStore, type PatientStatus } from "@/store/clinic-store";

const CONFIG: ScreenLayoutConfig = {
  module: "patients",
  title: "Service Queues",
  subtitle: "Outpatient Clinic",
  action: { label: "New Patient", onPress: () => router.push("/register") },
  tabs: [
    { id: "queue", label: "Service Queue" },
    { id: "registry", label: "All Patients" },
  ],
};

export default function PatientsScreen() {
  return (
    <ScreenLayout config={CONFIG}>
      <Body />
    </ScreenLayout>
  );
}

function Body() {
  const { activeTab } = useScreenLayout();
  return activeTab === "registry" ? <Registry /> : <ServiceQueue />;
}

// ── Service queue tab ────────────────────────────────────────────────────────

function ServiceQueue() {
  const queue = useClinicStore((s) => s.queue);
  const patientById = useClinicStore((s) => s.patientById);
  const advanceStage = useClinicStore((s) => s.advanceStage);
  const enqueue = useClinicStore((s) => s.enqueue);
  const [pickerOpen, setPickerOpen] = useState(false);

  const active = useMemo(
    () =>
      [...queue]
        .filter((e) => e.stage !== "completed")
        .sort((a, b) => a.createdAt - b.createdAt),
    [queue],
  );
  const activePatientIds = useMemo(
    () => active.map((e) => e.patientId),
    [active],
  );

  return (
    <View className="gap-4 px-3 pt-2">
      <View className="flex-row items-center justify-between">
        <Text className="text-sm font-semibold text-foreground">
          Patients in queue ({active.length})
        </Text>
        <Button
          size="sm"
          variant="outline"
          onPress={() => setPickerOpen(true)}
          className="h-9 min-h-0 rounded-full px-4"
          textClassName="text-sm"
          icon={
            <IconSymbol name="person.badge.plus" size={15} color="#7C3AED" />
          }
        >
          Add to queue
        </Button>
      </View>

      <View className="overflow-hidden rounded-2xl border border-border bg-card">
        {active.length === 0 ? (
          <View className="items-center px-4 py-10">
            <Text className="text-sm text-muted-foreground">
              Queue is empty.
            </Text>
          </View>
        ) : (
          active.map((entry) => (
            <QueueRow
              key={entry.id}
              entry={entry}
              patient={patientById(entry.patientId)}
              // onAdvance={() => advanceStage(entry.id)}
              onPressPatient={() => router.push(`/patients/${entry.patientId}`)}
            />
          ))
        )}
      </View>

      <PatientPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        excludeIds={activePatientIds}
        onSelect={(patientId) => enqueue(patientId, "not_urgent")}
      />
    </View>
  );
}

// ── Registry tab ─────────────────────────────────────────────────────────────

type FilterValue = "all" | PatientStatus;

function Registry() {
  const patients = useClinicStore((s) => s.patients);
  const [filter, setFilter] = useState<FilterValue>("all");
  const { md } = useBreakpoint();

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: patients.length };
    for (const p of patients) c[p.status] = (c[p.status] ?? 0) + 1;
    return c;
  }, [patients]);

  const options: FilterPillOption[] = [
    { label: "All", value: "all", count: counts.all },
    { label: "Active", value: "active", count: counts.active },
    { label: "New", value: "new", count: counts.new },
    { label: "Inactive", value: "inactive", count: counts.inactive },
    { label: "Incomplete", value: "incomplete", count: counts.incomplete },
  ];

  const filtered = useMemo(
    () =>
      filter === "all" ? patients : patients.filter((p) => p.status === filter),
    [patients, filter],
  );

  return (
    <View className="gap-4 px-3 pt-2">
      <FilterPills
        options={options}
        value={filter}
        onChange={(v) => setFilter(v as FilterValue)}
      />

      <View className="overflow-hidden rounded-2xl border border-border bg-card">
        {md ? (
          <View className="flex-row items-center gap-3 border-b border-border bg-muted px-4 py-2.5">
            <Text className="w-24 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              ID
            </Text>
            <Text className="w-9" />
            <Text className="flex-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Patient
            </Text>
            <Text className="w-28 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Age / Gender
            </Text>
            <Text className="w-32 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Contact
            </Text>
            <Text className="w-32 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Last Visit
            </Text>
            <Text className="w-24 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Status
            </Text>
          </View>
        ) : null}

        {filtered.map((p) => (
          <PatientRow
            key={p.id}
            patient={p}
            wide={md}
            onPress={() => router.push(`/patients/${p.id}`)}
          />
        ))}

        <View className="px-4 py-3">
          <Text className="text-xs text-muted-foreground">
            Showing {filtered.length} patient{filtered.length === 1 ? "" : "s"}
          </Text>
        </View>
      </View>
    </View>
  );
}
