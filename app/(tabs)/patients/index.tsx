import { useMemo, useState } from "react";
import { View, Text } from "react-native";
import { router } from "expo-router";
import {
  ScreenLayoutTabs,
  ScreenTabs,
  ScreenLayoutFlashList,
} from "@/components/screens/screen-layout-tabs";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import {
  FilterPills,
  type FilterPillOption,
} from "@/components/ui/filter-pills";
import { Button } from "@/components/ui/button";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { PatientRow } from "@/components/patients/patient-row";
import { QueueRow } from "@/components/triage/queue-row";
import { PatientPicker } from "@/components/patients/patient-picker";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import {
  usePatientsStore,
  type PatientStatus,
  type ClinicPatient,
} from "@/store/patients-store";
import { useQueueStore, type QueueEntry } from "@/store/queue-store";
import { useThemeColor } from "@/hooks/use-theme-color";

const CONFIG: ScreenLayoutConfig = {
  module: "patients",
  title: "Service Queues",
  subtitle: "Outpatient Clinic",
  action: {
    label: "New Patient",
    onPress: () => router.push("/patients/register"),
  },
  tabs: [
    { id: "queue", label: "Service Queue" },
    { id: "registry", label: "All Patients" },
  ],
};

export default function PatientsScreen() {
  return (
    <ScreenLayoutTabs config={CONFIG}>
      <ScreenTabs.Tab name="queue">
        <ServiceQueue />
      </ScreenTabs.Tab>
      <ScreenTabs.Tab name="registry">
        <Registry />
      </ScreenTabs.Tab>
    </ScreenLayoutTabs>
  );
}

// ── Service queue tab ────────────────────────────────────────────────────────

function QueueHeader({ count, onAdd }: { count: number; onAdd: () => void }) {
  const primaryColor = useThemeColor("primary");
  return (
    <View className="flex-row items-center justify-between pb-3">
      <Text className="text-sm font-semibold text-foreground">
        Patients in queue ({count})
      </Text>
      <Button
        size="sm"
        variant="outline"
        onPress={onAdd}
        className="h-9 min-h-0 rounded-full px-4"
        textClassName="text-sm"
        icon={
          <IconSymbol name="person.badge.plus" size={15} color={primaryColor} />
        }
      >
        Add to queue
      </Button>
    </View>
  );
}

function ServiceQueue() {
  const queue = useQueueStore((s) => s.queue);
  const patientById = usePatientsStore((s) => s.patientById);
  const enqueue = useQueueStore((s) => s.enqueue);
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
    <>
      <ScreenLayoutFlashList<QueueEntry>
        data={active}
        keyExtractor={(e) => e.id}
        renderItem={({ item }) => (
          <QueueRow
            entry={item}
            patient={patientById(item.patientId)}
            onPressPatient={() => router.push(`/patients/${item.patientId}`)}
          />
        )}
        ListEmptyComponent={
          <View className="items-center py-10">
            <Text className="text-sm text-muted-foreground">
              Queue is empty.
            </Text>
          </View>
        }
      />
      <PatientPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        excludeIds={activePatientIds}
        onSelect={(patientId) => enqueue(patientId, "not_urgent")}
      />
    </>
  );
}

// ── Registry tab ─────────────────────────────────────────────────────────────

type FilterValue = "all" | PatientStatus;

function RegistryHeader({
  options,
  filter,
  onChange,
  wide,
}: {
  options: FilterPillOption[];
  filter: FilterValue;
  onChange: (v: FilterValue) => void;
  wide: boolean;
}) {
  return (
    <View className="gap-3 pb-2">
      <FilterPills
        options={options}
        value={filter}
        onChange={(v) => onChange(v as FilterValue)}
      />
      {wide ? (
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
    </View>
  );
}

function Registry() {
  const patients = usePatientsStore((s) => s.patients);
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
    <>
      <ScreenLayoutFlashList<ClinicPatient>
        data={filtered}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => (
          <PatientRow
            patient={item}
            wide={md}
            onPress={() => router.push(`/patients/${item.id}`)}
          />
        )}
        ListEmptyComponent={
          <View className="items-center py-10">
            <Text className="text-sm text-muted-foreground">
              No patients found.
            </Text>
          </View>
        }
        ListFooterComponent={
          <View className="px-4 py-3">
            <Text className="text-xs text-muted-foreground">
              Showing {filtered.length} patient
              {filtered.length === 1 ? "" : "s"}
            </Text>
          </View>
        }
      />
    </>
  );
}
