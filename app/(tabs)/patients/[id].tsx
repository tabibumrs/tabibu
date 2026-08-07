import { useEffect, useMemo, useState } from "react";
import { View, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ScreenLayout } from "@/components/screens/screen-layout";
import {
  ScreenLayoutTabs,
  ScreenTabs,
  ScreenLayoutScrollView,
} from "@/components/screens/screen-layout-tabs";
import type {
  ScreenLayoutConfig,
  ScreenFilterConfig,
} from "@/components/screens/screen-layout";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { PatientWorkspace } from "@/components/patients/workspace/patient-workspace";
import { usePatientVisitActions } from "@/components/patients/workspace/use-patient-visit-actions";
import { useWorkspaceStore } from "@/store/workspace-store";
import { SummaryTab } from "@/components/patients/tabs/summary-tab";
import { VitalsTab } from "@/components/patients/tabs/vitals-tab";
import { VisitsTab } from "@/components/patients/tabs/visits-tab";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { usePatientsStore } from "@/store/patients-store";
import { useReferenceStore } from "@/store/reference-store";
import type { Patient } from "@/types/patients";
import type { ListOptions } from "@/types/api";
import { formatDate, fullName, ageFromBirthdate } from "@/lib/format";

const TABS = [
  { id: "summary", label: "Summary" },
  { id: "vitals", label: "Vitals & Biometrics" },
  { id: "medications", label: "Medications" },
  { id: "orders", label: "Orders" },
  { id: "results", label: "Results" },
  { id: "visits", label: "Visits" },
  { id: "allergies", label: "Allergies" },
  { id: "conditions", label: "Conditions" },
  { id: "immunizations", label: "Immunizations" },
  { id: "attachments", label: "Attachments" },
  { id: "programs", label: "Programs" },
  { id: "appointments", label: "Appointments" },
  { id: "billing", label: "Billing" },
];

const NOT_FOUND_CONFIG: ScreenLayoutConfig = {
  module: "patients",
  title: "Patient",
};

/** Compact persistent strip in the hero showing key patient identity facts —
 * always visible regardless of which tab is active, distinct from the
 * Summary tab's own (editable) Identity card. */
function PatientBioStrip({ patient }: { patient: Patient }) {
  const person = patient.person;
  const age = ageFromBirthdate(person.birthdate);
  const sexLabel =
    person.sex === "male"
      ? "Male"
      : person.sex === "female"
        ? "Female"
        : "Other";

  const facts = [
    person.birthdate
      ? `DOB ${formatDate(person.birthdate)}${age !== null ? ` (${age} yrs)` : ""}`
      : null,
    sexLabel,
    person.primary_phone ?? null,
  ].filter(Boolean) as string[];

  return (
    <View className="flex-row items-center gap-3 pb-2 pt-1">
      <Avatar given={person.given_name} family={person.family_name} size={36} />
      <View className="flex-1 min-w-0">
        <View className="flex flex-col md:flex-row flex-wrap gap-x-2 gap-y-0.5">
          {facts.map((f, i) => (
            <View key={f} className="flex-row items-center gap-2">
              {i > 0 ? (
                <View className="h-3 w-px bg-border hidden md:block" />
              ) : null}
              <Text className="text-xs text-muted-foreground" numberOfLines={1}>
                {f}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

export default function PatientDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const patient = usePatientsStore((s) => s.patients.find((p) => p.id === id));
  const getPatient = usePatientsStore((s) => s.getPatient);
  const [notFound, setNotFound] = useState(false);
  const { md } = useBreakpoint();

  useEffect(() => {
    if (!id) return;
    setNotFound(false);
    getPatient(id).then((res) => {
      if (!res.ok) setNotFound(true);
    });
  }, [id, getPatient]);

  if (notFound) {
    return (
      <ScreenLayout config={NOT_FOUND_CONFIG}>
        <NotFound />
      </ScreenLayout>
    );
  }

  // Not yet fetched (and no cached copy from a prior list fetch) — render
  // nothing rather than a not-found flash while the request is in flight.
  if (!patient) return null;

  return <PatientDetailContent patient={patient} md={md} />;
}

/**
 * Split from PatientDetailScreen so usePatientVisitActions (and the other
 * hooks below) only ever run once `patient` is confirmed non-null — hooks
 * can't be called conditionally/after an early return in the parent.
 *
 * This screen owns fetching `patient` (above) and hands it down as a plain
 * prop to each tab — SummaryTab/VitalsTab/VisitsTab each fetch their own
 * *additional* data (vitals, visits) independently, the same way
 * patients/index.tsx's own per-tab Patients() component does, but never
 * re-fetch the patient record itself.
 */
function PatientDetailContent({
  patient,
  md,
}: {
  patient: Patient;
  md: boolean;
}) {
  const setMoveOpen = useWorkspaceStore((s) => s.setMoveOpen);
  const { hasActiveVisit, activeEntry, toggleVisit } = usePatientVisitActions(
    patient.id,
  );

  // Populated once VisitsTab's own GET /visits fetch resolves and reports
  // its catalog back up — same "child fetches, parent builds the filter
  // sheet config" split as patients/index.tsx's own listOptions state.
  const [visitsListOptions, setVisitsListOptions] =
    useState<ListOptions | null>(null);
  const visitTypes = useReferenceStore((s) => s.visitTypes);
  const departments = useReferenceStore((s) => s.departments);

  // query/patient_id/patient_identifier(_type) are all implied by already
  // being on this one patient's own Visits tab — hidden rather than left
  // for the user to redundantly fill in. visit_type_id/department_id are
  // id-typed filters resolved to a Select of pre-fetched reference options,
  // same convention patients/index.tsx already applies to the identical
  // two fields (see its own filterOverrides doc comment).
  const visitsFilterOverrides = useMemo(
    () => ({
      query: { hidden: true },
      patient_id: { hidden: true },
      patient_identifier: { hidden: true },
      patient_identifier_type: { hidden: true },
      visit_type_id: {
        type: "select" as const,
        options: visitTypes.map((t) => ({
          label: t.name,
          value: String(t.id),
        })),
      },
      department_id: {
        type: "select" as const,
        options: departments.map((d) => ({
          label: d.name,
          value: String(d.id),
        })),
      },
    }),
    [visitTypes, departments],
  );
  const visitsFilterConfig: ScreenFilterConfig = useMemo(
    () => ({
      options: visitsListOptions?.filters,
      sortFields: visitsListOptions?.sort_fields,
      fieldOverrides: visitsFilterOverrides,
    }),
    [visitsListOptions, visitsFilterOverrides],
  );

  const config: ScreenLayoutConfig = {
    module: "patients",
    title: fullName(patient.person.given_name, patient.person.family_name),
    headerExtra: <PatientBioStrip patient={patient} />,
    headerExtraHeight: md ? 60 : 90,
    showBack: true,
    maxVisibleActions: 2,
    actions: [
      {
        label: hasActiveVisit ? "End active visit" : "Start visit",
        icon: hasActiveVisit ? "xmark.circle" : "play.circle",
        onPress: toggleVisit,
      },
      ...(activeEntry
        ? [
            {
              label: "Move in queue",
              icon: "arrow.right.circle",
              onPress: () => setMoveOpen(true),
            },
          ]
        : []),
      {
        label: "Edit information",
        icon: "pencil",
        onPress: () => {},
      },
      {
        label: "Delete patient",
        icon: "trash",
        variant: "destructive",
        onPress: () => {},
      },
    ],
    tabs: TABS,
    filters: { visits: visitsFilterConfig },
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenLayoutTabs config={config}>
        <ScreenTabs.Tab name="summary">
          <SummaryTab patient={patient} />
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="vitals">
          <VitalsTab patient={patient} />
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="medications">
          <ScreenLayoutScrollView>
            <EmptyTab label="Medications" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="orders">
          <ScreenLayoutScrollView>
            <EmptyTab label="Orders" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="results">
          <ScreenLayoutScrollView>
            <EmptyTab label="Results" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="visits">
          <VisitsTab patient={patient} onListOptions={setVisitsListOptions} />
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="allergies">
          <ScreenLayoutScrollView>
            <EmptyTab label="Allergies" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="conditions">
          <ScreenLayoutScrollView>
            <EmptyTab label="Conditions" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="immunizations">
          <ScreenLayoutScrollView>
            <EmptyTab label="Immunizations" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="attachments">
          <ScreenLayoutScrollView>
            <EmptyTab label="Attachments" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="programs">
          <ScreenLayoutScrollView>
            <EmptyTab label="Programs" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="appointments">
          <ScreenLayoutScrollView>
            <EmptyTab label="Appointments" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="billing">
          <ScreenLayoutScrollView>
            <EmptyTab label="Billing" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
      </ScreenLayoutTabs>
      <PatientWorkspace patientId={patient.id} />
    </View>
  );
}

function NotFound() {
  return (
    <View className="items-center gap-3 px-4 py-16">
      <Text className="text-sm text-muted-foreground">Patient not found.</Text>
      <Button
        variant="outline"
        size="sm"
        className="rounded-full px-4"
        onPress={() => router.back()}
      >
        Go back
      </Button>
    </View>
  );
}

/** No real backend module yet for this tab — an honest empty state, not
 * fabricated data. */
function EmptyTab({ label }: { label: string }) {
  return (
    <View className="items-center rounded-2xl border border-border bg-card px-4 py-12 border-continuous">
      <Text className="text-sm font-medium text-foreground">{label}</Text>
      <Text className="mt-1 text-sm text-muted-foreground">
        No records yet.
      </Text>
    </View>
  );
}
