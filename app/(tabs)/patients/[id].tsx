import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import { View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Alert } from "@/components/ui/alert";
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
import { PatientWorkspace } from "@/components/patients/workspace/patient-workspace";
import { PatientBioStrip } from "@/components/patients/patient-bio-strip";
import { SummaryTab } from "@/components/patients/tabs/summary-tab";
import { VitalsTab } from "@/components/patients/tabs/vitals-tab";
import { VisitsTab } from "@/components/patients/tabs/visits-tab";
import { EncountersTab } from "@/components/patients/tabs/encounters-tab";
import { NotFound } from "@/components/shared/not-found";
import { EmptyTab } from "@/components/shared/empty-tab";
import { RequireData } from "@/components/shared/require-data";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { toast } from "@/components/ui/toast";
import type { ActionButtonItem } from "@/components/ui/action-button";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useThemeColor } from "@/hooks/use-theme-color";
import { forms } from "@/lib/forms/runtime";
import { usePatientsStore } from "@/store/patients-store";
import { useReferenceStore } from "@/store/reference-store";
import { useVisitsStore } from "@/store/visits-store";
import { useUIStore } from "@/store/ui-store";
import { subscribeToUpdates } from "@/store/notifications-store";
import type { Patient } from "@/types/patients";
import type { Visit } from "@/types/visits";
import type { ListOptions } from "@/types/api";
import { fullName } from "@/lib/format";

const TABS = [
  { id: "summary", label: "Summary" },
  { id: "vitals", label: "Vitals & Biometrics" },
  { id: "visits", label: "Visits" },
  { id: "encounters", label: "Encounters" },
  { id: "diagnoses", label: "Diagnoses" },
  { id: "medications", label: "Medications" },
  { id: "orders", label: "Orders" },
  { id: "results", label: "Results" },
  { id: "allergies", label: "Allergies" },
  { id: "conditions", label: "Conditions" },
  { id: "immunizations", label: "Immunizations" },
  { id: "procedures", label: "Procedures" },
  { id: "attachments", label: "Attachments" },
  { id: "programs", label: "Programs" },
  { id: "appointments", label: "Appointments" },
  { id: "billing", label: "Billing" },
];

const NOT_FOUND_CONFIG: ScreenLayoutConfig = {
  module: "patients",
  title: "Patient",
};

export default function PatientDetailScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const getPatient = usePatientsStore((s) => s.getPatient);
  // Split back into given/family name — see patients/index.tsx's own
  // onPress, which combined them into this one param. `given_name` is
  // assumed to be a single token; whatever's left (possibly multi-word)
  // is the family name. Undefined when navigated to directly (deep link,
  // browser refresh) rather than from the list row — `fallbackName` below
  // is then also undefined, and the title falls all the way back to
  // "Patient" until the real fetch resolves.
  const fallbackName = useMemo(() => {
    if (!name) return "Patient";
    const [given_name, ...rest] = name.split(" ");
    return fullName(given_name, rest.join(" "));
  }, [name]);
  // `Patient | null`, never a placeholder cast — a fake `{} as Patient`
  // would crash the moment anything below dereferences `.person.given_name`
  // etc. `null` is the honest "not loaded yet" state every consumer below
  // (config.title, PatientBioStrip, each tab body, PatientWorkspace) guards
  // against instead.
  const [patient, setPatient] = useState<Patient | null>(null);
  const [notFound, setNotFound] = useState(false);
  const { md } = useBreakpoint();

  useEffect(() => {
    if (!id) return;
    setNotFound(false);
    setPatient(null);
    getPatient(id).then((res) => {
      if (res.ok) setPatient(res.data);
      else setNotFound(true);
    });
  }, [id, getPatient]);

  // Live-syncs this one patient if it changes elsewhere (another session, or
  // — once wired server-side — an edit that only touched the linked Person
  // row) — complements the direct setPatient() SummaryTab's own save calls
  // (that path is immediate/guaranteed; this one covers changes this screen
  // didn't itself trigger). Reuses the same "patients" pub/sub
  // store/patients-store.ts's own realtime handler already taps — additive,
  // not competing. Unlike that store's app-lifetime subscription, this is a
  // component and must unsubscribe on unmount/id change.
  useEffect(() => {
    if (!id) return;
    return subscribeToUpdates("patients", (update) => {
      if (!update.data) return;
      const updated = update.data as Patient;
      if (updated.id !== id) return;

      if (update.action === "voided") {
        toast("Patient deleted", {
          description: "This patient record was deleted.",
          duration: 8000,
        });
        router.back();
        return;
      }
      if (update.action === "created" || update.action === "updated") {
        setPatient(updated);
      }
    });
  }, [id]);

  if (notFound) {
    return (
      <ScreenLayout config={NOT_FOUND_CONFIG}>
        <NotFound title="Patient not found." />
      </ScreenLayout>
    );
  }

  // No early `if (!patient) return null` — PatientDetailContent renders its
  // shell (header, tab strip) immediately with `patient: null`, showing a
  // FullScreenLoader in each data-dependent tab's own content pane instead
  // of leaving the whole screen blank while the fetch is in flight.
  // `fallbackName` covers the header title for that same window — see its
  // own comment above.
  return (
    <PatientDetailContent
      patient={patient}
      onPatientChange={setPatient}
      fallbackName={fallbackName}
      md={md}
    />
  );
}

/**
 * This screen owns fetching `patient` (above) and hands it down as a plain
 * prop to each tab — SummaryTab/VitalsTab/VisitsTab each fetch their own
 * *additional* data (vitals, visits) independently, the same way
 * patients/index.tsx's own per-tab Patients() component does, but never
 * re-fetch the patient record itself. `patient` is `null` until that fetch
 * resolves — every patient-dependent piece below (title, headerExtra, tab
 * bodies, PatientWorkspace) guards for that, falling back to a
 * FullScreenLoader (or omitting itself) rather than assuming non-null.
 * `fallbackName` (from the list row's own navigation params, see
 * patients/index.tsx) fills the header title during that same window
 * instead of a generic "Patient", avoiding a layout-shifting title swap
 * the instant the real fetch resolves.
 */
function PatientDetailContent({
  patient,
  onPatientChange,
  fallbackName,
  md,
}: {
  patient: Patient | null;
  onPatientChange: (patient: Patient) => void;
  fallbackName: string;
  md: boolean;
}) {
  // Populated once VisitsTab's own GET /visits fetch resolves and reports
  // its catalog back up — same "child fetches, parent builds the filter
  // sheet config" split as patients/index.tsx's own listOptions state.
  const [visitsListOptions, setVisitsListOptions] =
    useState<ListOptions | null>(null);
  // Same pattern for the Encounters tab's own GET /encounters catalog.
  const [encountersListOptions, setEncountersListOptions] =
    useState<ListOptions | null>(null);
  const visitTypes = useReferenceStore((s) => s.visitTypes);
  const encounterTypes = useReferenceStore((s) => s.encounterTypes);
  const departments = useReferenceStore((s) => s.departments);
  const fetchVisits = useVisitsStore((s) => s.fetchVisits);
  const updateVisit = useVisitsStore((s) => s.updateVisit);
  const primaryForeground = useThemeColor("primary-foreground");

  // The patient's current active visit (if any) — drives the header's
  // Start/End Visit action and gates the Record Vitals action button.
  // Refetched (not derived from VisitsTab's own, differently-filtered list)
  // since [id].tsx needs this regardless of which tab or filters are active.
  const [activeVisit, setActiveVisit] = useState<Visit | null>(null);
  const refreshActiveVisit = useCallback(async () => {
    if (!patient) return;
    const res = await fetchVisits({
      patient_id: patient.id,
      status: "active",
      per_page: 1,
    });
    setActiveVisit(res.ok ? (res.data.data[0] ?? null) : null);
  }, [patient, fetchVisits]);

  useEffect(() => {
    refreshActiveVisit();
  }, [refreshActiveVisit]);

  // Covers "Record Vitals" (screen presentation — router.back() refocuses
  // this screen) and opportunistically refreshes whichever of the
  // Visits/Encounters/Vitals tabs is currently mounted, so returning from
  // either form reflects the change without a manual Refresh tap.
  useFocusEffect(
    useCallback(() => {
      refreshActiveVisit();
      refreshFns.current["visits"]?.();
      refreshFns.current["encounters"]?.();
      refreshFns.current["vitals"]?.();
    }, [refreshActiveVisit]),
  );

  // Covers "Start Visit" (sheet presentation — never changes focus, since
  // GlobalFormSheetHost is an overlay, not a routed screen). Every dismiss
  // path (success or cancel) routes through closeFormSheet(), so this fires
  // exactly when the sheet closes.
  const activeFormSheet = useUIStore((s) => s.activeFormSheet);
  const prevFormSheetRef = useRef(activeFormSheet);
  useEffect(() => {
    if (prevFormSheetRef.current && !activeFormSheet) {
      refreshActiveVisit();
    }
    prevFormSheetRef.current = activeFormSheet;
  }, [activeFormSheet, refreshActiveVisit]);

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

  // patient_id is implied by already being on this one patient's own
  // Encounters tab — hidden rather than left for the user to redundantly
  // fill in. encounter_type_id/department_id are id-typed filters resolved
  // to a Select of pre-fetched reference options, same convention as
  // visitsFilterOverrides above (department_id reuses the same
  // already-fetched `departments`, not refetched).
  const encountersFilterOverrides = useMemo(
    () => ({
      patient_id: { hidden: true },
      encounter_type_id: {
        type: "select" as const,
        options: encounterTypes.map((t) => ({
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
    [encounterTypes, departments],
  );
  const encountersFilterConfig: ScreenFilterConfig = useMemo(
    () => ({
      options: encountersListOptions?.filters,
      sortFields: encountersListOptions?.sort_fields,
      fieldOverrides: encountersFilterOverrides,
    }),
    [encountersListOptions, encountersFilterOverrides],
  );

  const refreshFns = useRef<Record<string, () => Promise<void>>>({});
  const registerRefresh = useCallback(
    (tabId: string, fn: () => Promise<void>) => {
      refreshFns.current[tabId] = fn;
    },
    [],
  );

  // ScreenActionsRow/IconSlot own no animation state themselves — they just
  // render whatever icon name this screen hands them. Swapping the name to
  // "spin.arrow.clockwise" while the refresh is in flight (and back once it
  // settles) is what makes IconSymbol spin it, entirely on its own — see
  // IconSymbol's own doc comment.
  const [refreshIcon, setRefreshIcon] = useState<
    "arrow.clockwise" | "spin.arrow.clockwise"
  >("arrow.clockwise");

  const config: ScreenLayoutConfig = {
    module: "patients",
    title: patient
      ? fullName(patient.person.given_name, patient.person.family_name)
      : fallbackName,
    headerExtra: patient ? <PatientBioStrip patient={patient} /> : undefined,
    headerExtraHeight: md ? 60 : 90,
    showBack: true,
    maxVisibleActions: 2,
    actions: [
      {
        label: activeVisit ? "End active visit" : "Start visit",
        icon: activeVisit ? "xmark.circle" : "play.circle",
        onPress: () => {
          if (!patient) return;
          if (!activeVisit) {
            forms.open("visits.start-visit", { patientId: patient.id });
            return;
          }
          Alert.alert(
            "End this visit?",
            "This closes the patient's active visit.",
            [
              { text: "Cancel", style: "cancel" },
              {
                text: "End Visit",
                style: "destructive",
                onPress: async () => {
                  const res = await updateVisit(activeVisit.id, {
                    status: "closed",
                  });
                  if (!res.ok) {
                    toast.error("Couldn't end the visit", {
                      description: res.error,
                      duration: 8000,
                    });
                    return;
                  }
                  setActiveVisit(null);
                },
              },
            ],
          );
        },
      },
      {
        label: "Refresh",
        icon: refreshIcon,
        onPress: (activeTab) => {
          const fn = activeTab ? refreshFns.current[activeTab] : undefined;
          const toRun = fn ? [fn] : Object.values(refreshFns.current);
          setRefreshIcon("spin.arrow.clockwise");
          Promise.all(toRun.map((f) => f())).finally(() =>
            setRefreshIcon("arrow.clockwise"),
          );
        },
      },
      {
        label: "Restrict access",
        icon: "lock.fill",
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
    filters: { visits: visitsFilterConfig, encounters: encountersFilterConfig },
  };

  const recordVitalsItem: ActionButtonItem | null = patient
    ? {
        icon: (
          <IconSymbol
            name="waveform.path.ecg"
            size={20}
            color={primaryForeground}
          />
        ),
        label: "Record Vitals",
        onPress: () => {
          if (!activeVisit) {
            toast.error("Start a visit before recording vitals");
            return;
          }
          forms.open("clinical.collect-vitals", {
            patientId: patient.id,
            visitId: String(activeVisit.id),
          });
        },
      }
    : null;

  return (
    <View style={{ flex: 1 }}>
      <ScreenLayoutTabs config={config}>
        <ScreenTabs.Tab name="summary">
          <RequireData data={patient}>
            {(p) => (
              <SummaryTab
                patient={p}
                onRegisterRefresh={registerRefresh}
                onPatientChange={onPatientChange}
              />
            )}
          </RequireData>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="vitals">
          <RequireData data={patient}>
            {(p) => (
              <VitalsTab patient={p} onRegisterRefresh={registerRefresh} />
            )}
          </RequireData>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="visits">
          <RequireData data={patient}>
            {(p) => (
              <VisitsTab
                patient={p}
                onListOptions={setVisitsListOptions}
                onRegisterRefresh={registerRefresh}
              />
            )}
          </RequireData>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="encounters">
          <RequireData data={patient}>
            {(p) => (
              <EncountersTab
                patient={p}
                onListOptions={setEncountersListOptions}
                onRegisterRefresh={registerRefresh}
              />
            )}
          </RequireData>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="diagnoses">
          <ScreenLayoutScrollView>
            <EmptyTab label="Diagnoses" />
          </ScreenLayoutScrollView>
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
        <ScreenTabs.Tab name="procedures">
          <ScreenLayoutScrollView>
            <EmptyTab label="Procedures" />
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
      <PatientWorkspace items={recordVitalsItem ? [recordVitalsItem] : []} />
    </View>
  );
}
