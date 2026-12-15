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
import { AllergiesTab } from "@/components/patients/tabs/allergies-tab";
import { ConditionsTab } from "@/components/patients/tabs/conditions-tab";
import { DiagnosesTab } from "@/components/patients/tabs/diagnoses-tab";
import { VisitsTab } from "@/components/patients/tabs/visits-tab";
import { OrdersTab } from "@/components/patients/tabs/orders-tab";
import { EncountersTab } from "@/components/patients/tabs/encounters-tab";
import { AttachmentsTab } from "@/components/patients/tabs/attachments-tab";
import { DocumentsTab } from "@/components/patients/tabs/documents-tab";
import { AppointmentsTab } from "@/components/patients/tabs/appointments-tab";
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
import { usePrivilege } from "@/hooks/use-privilege";
import { useAdminStore } from "@/store/admin-store";
import { useReferenceStore } from "@/store/reference-store";
import { useVisitsStore } from "@/store/visits-store";
import { useUIStore } from "@/store/ui-store";
import { subscribeToUpdates } from "@/store/notifications-store";
import type { Patient } from "@/types/patients";
import type { Visit } from "@/types/visits";
import type { ListOptions } from "@/types/api";
import { fullName } from "@/lib/format";
import { withSheetHost } from "@/components/sheets/with-sheet-host";

const TABS = [
  { id: "summary", label: "Summary" },
  { id: "vitals", label: "Vitals & Biometrics" },
  { id: "visits", label: "Visits" },
  { id: "encounters", label: "Encounters" },
  { id: "diagnoses", label: "Diagnoses" },
  { id: "medications", label: "Medications" },
  { id: "orders", label: "Orders" },
  { id: "results", label: "Results" },
  { id: "documents", label: "Notes & reports" },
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
  ignoreSidebarInset: true,
  title: "Patient",
};

function PatientDetailScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const getPatient = usePatientsStore((s) => s.getPatient);
  // Splits the combined "given family" param back apart (see
  // patients/index.tsx's onPress) — undefined on a deep link, in which case
  // the title falls back to "Patient" until the fetch resolves.
  const fallbackName = useMemo(() => {
    if (!name) return "Patient";
    const [given_name, ...rest] = name.split(" ");
    return fullName(given_name, rest.join(" "));
  }, [name]);
  // `null` (not a placeholder `{} as Patient` cast) so every consumer below
  // can guard against "not loaded yet" instead of crashing on missing fields.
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

  // Live-syncs this patient from elsewhere (another session, a Person-row
  // edit) — complements SummaryTab's own immediate setPatient() on save.
  // Component-scoped, so unlike patients-store's app-lifetime subscription
  // this one unsubscribes on unmount/id change.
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

  // No early `if (!patient) return null` — the shell renders immediately with
  // `patient: null` so each tab shows its own loader instead of blanking the
  // whole screen while the fetch is in flight.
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
 * Owns fetching `patient` and passes it down; each tab fetches its own
 * additional data but never re-fetches the patient record itself.
 * `patient` is `null` until that resolves, so every consumer here guards
 * for that instead of assuming non-null.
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
  // Same pattern for the Orders tab's own GET /orders catalog.
  const [ordersListOptions, setOrdersListOptions] =
    useState<ListOptions | null>(null);
  const visitTypes = useReferenceStore((s) => s.visitTypes);
  const encounterTypes = useReferenceStore((s) => s.encounterTypes);
  const departments = useReferenceStore((s) => s.departments);
  const fetchVisits = useVisitsStore((s) => s.fetchVisits);
  const updateVisit = useVisitsStore((s) => s.updateVisit);
  const primaryForeground = useThemeColor("primary-foreground");

  // Active visit drives the header's Start/End action and gates Record
  // Vitals — refetched independently since it's needed regardless of tab/filters.
  const [activeVisit, setActiveVisit] = useState<Visit | null>(null);
  const canManageAccess = usePrivilege("admin:resources:manage");
  const canDeletePatient = usePrivilege("patients:write");
  const resourceTable = usePatientsStore((s) => s.patientMeta?.resource_table) ?? "patients";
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

  // Refreshes on refocus (e.g. returning from "Record Vitals" via
  // router.back()) so mounted tabs reflect changes without a manual refresh.
  useFocusEffect(
    useCallback(() => {
      refreshActiveVisit();
      refreshFns.current["visits"]?.();
      refreshFns.current["encounters"]?.();
      refreshFns.current["vitals"]?.();
      refreshFns.current["allergies"]?.();
      refreshFns.current["conditions"]?.();
      refreshFns.current["diagnoses"]?.();
    }, [refreshActiveVisit]),
  );

  // Covers "Start Visit" (a sheet page, not a routed screen, so it doesn't
  // trigger useFocusEffect above) — fires when a sheet closes.
  const sheetOpen = useUIStore((s) =>
    Object.values(s.sheetStacks).some((stack) => stack.length > 0),
  );
  const prevSheetOpenRef = useRef(sheetOpen);
  useEffect(() => {
    if (prevSheetOpenRef.current && !sheetOpen) {
      refreshActiveVisit();
    }
    prevSheetOpenRef.current = sheetOpen;
  }, [sheetOpen, refreshActiveVisit]);

  // Patient-identifying fields are hidden (implied by being on this
  // patient's tab already); visit_type_id/department_id resolve to Selects
  // of pre-fetched options, matching patients/index.tsx's own convention.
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

  // patient_id hidden (implied by this patient's Encounters tab); same
  // Select-of-pre-fetched-options convention as visitsFilterOverrides above.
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

  // patient_id hidden (implied by this patient's Orders tab) — unlike
  // visitsFilterOverrides/encountersFilterOverrides, `query` is NOT hidden
  // here: this tab needs search (the backend's GET /orders declares a real
  // "query" filter field, see models.ListOrdersFilterOptions).
  const ordersFilterOverrides = useMemo(
    () => ({
      patient_id: { hidden: true },
      department_id: {
        type: "select" as const,
        options: departments.map((d) => ({
          label: d.name,
          value: String(d.id),
        })),
      },
    }),
    [departments],
  );
  const ordersFilterConfig: ScreenFilterConfig = useMemo(
    () => ({
      options: ordersListOptions?.filters,
      sortFields: ordersListOptions?.sort_fields,
      fieldOverrides: ordersFilterOverrides,
    }),
    [ordersListOptions, ordersFilterOverrides],
  );

  const refreshFns = useRef<Record<string, () => Promise<void>>>({});
  const registerRefresh = useCallback(
    (tabId: string, fn: () => Promise<void>) => {
      refreshFns.current[tabId] = fn;
    },
    [],
  );

  // Swapping the icon name to "spin.arrow.clockwise" during the refresh is
  // what makes IconSymbol animate it — see IconSymbol's own doc comment.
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
    ignoreSidebarInset: true,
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
        hidden: !canManageAccess,
        onPress: async () => {
          if (!patient) return;
          const res = await useAdminStore.getState().restrictResource(resourceTable, patient.id, true);
          if (!res.ok) toast.error("Couldn't restrict the record", { description: res.error });
          else toast.success("Record restricted", { description: "Only staff you grant access can open it." });
        },
      },
      {
        label: "Grant access…",
        icon: "person.badge.plus",
        hidden: !canManageAccess,
        onPress: () => patient && forms.open("admin.grant-access", { table: resourceTable, id: patient.id }),
      },
      {
        label: "Lift restriction",
        icon: "lock.open",
        hidden: !canManageAccess,
        onPress: async () => {
          if (!patient) return;
          const res = await useAdminStore.getState().restrictResource(resourceTable, patient.id, false);
          if (!res.ok) toast.error("Couldn't lift the restriction", { description: res.error });
          else toast.success("Restriction lifted");
        },
      },
      {
        label: "Delete patient",
        icon: "trash",
        variant: "destructive",
        hidden: !canDeletePatient,
        onPress: () => {
          if (!patient) return;
          Alert.alert("Delete this patient?", "Their record is voided and disappears from every list.", [
            { text: "Cancel", style: "cancel" },
            {
              text: "Delete",
              style: "destructive",
              onPress: async () => {
                const res = await usePatientsStore.getState().voidPatient(patient.id);
                if (!res.ok) {
                  toast.error("Couldn't delete the patient", { description: res.error });
                  return;
                }
                toast.success("Patient deleted");
                router.back();
              },
            },
          ]);
        },
      },
    ],
    tabs: TABS,
    filters: {
      visits: visitsFilterConfig,
      encounters: encountersFilterConfig,
      orders: ordersFilterConfig,
    },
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
        systemImage: "waveform.path.ecg",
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

  // Unlike Record Vitals, allergy capture isn't tied to an active visit
  // (encounter_id is optional on the backend request) — available any time
  // the patient record is loaded.
  const recordAllergyItem: ActionButtonItem | null = patient
    ? {
        icon: (
          <IconSymbol
            name="exclamationmark.triangle.fill"
            size={20}
            color={primaryForeground}
          />
        ),
        systemImage: "exclamationmark.triangle.fill",
        label: "Record Allergy",
        onPress: () => {
          forms.open("clinical.record-allergy", { patientId: patient.id });
        },
      }
    : null;

  // Same reasoning as recordAllergyItem — condition capture isn't tied to
  // an active visit, available any time the patient record is loaded.
  const recordConditionItem: ActionButtonItem | null = patient
    ? {
        icon: (
          <IconSymbol
            name="list.clipboard"
            size={20}
            color={primaryForeground}
          />
        ),
        systemImage: "list.clipboard",
        label: "Record Condition",
        onPress: () => {
          forms.open("clinical.record-condition", { patientId: patient.id });
        },
      }
    : null;

  // Same gate as recordVitalsItem — a diagnosis is always captured against
  // an encounter (POST /encounters/:id/diagnoses), and this form creates a
  // fresh one under the active visit just like Record Vitals does, rather
  // than tracking a separate "active encounter" concept.
  const recordDiagnosisItem: ActionButtonItem | null = patient
    ? {
        icon: (
          <IconSymbol name="stethoscope" size={20} color={primaryForeground} />
        ),
        systemImage: "stethoscope",
        label: "Record Diagnosis",
        onPress: () => {
          if (!activeVisit) {
            toast.error("Start a visit before recording a diagnosis");
            return;
          }
          forms.open("clinical.record-diagnosis", {
            patientId: patient.id,
            visitId: String(activeVisit.id),
          });
        },
      }
    : null;

  // Needs an active visit, same gate as recordVitalsItem/recordDiagnosisItem
  // — orders.CreateOrderRequest requires encounter_id, which the form
  // itself resolves from visitId (reusing the visit's most recent
  // encounter, or creating one if none exists yet) — see
  // lib/forms/orders/create-order.tsx's own save() for why this stays a
  // single-step form rather than record-diagnosis's own two-step
  // create-encounter-then-record pattern.
  const createOrderItem: ActionButtonItem | null = patient
    ? {
        icon: (
          <IconSymbol name="cross.case" size={20} color={primaryForeground} />
        ),
        systemImage: "cross.case",
        label: "New order",
        onPress: () => {
          if (!activeVisit) {
            toast.error("Start a visit before creating an order");
            return;
          }
          forms.open("orders.create-order", {
            patientId: patient.id,
            visitId: String(activeVisit.id),
            departmentId: activeVisit.department_id
              ? String(activeVisit.department_id)
              : undefined,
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
          <RequireData data={patient}>
            {(p) => (
              <DiagnosesTab patient={p} onRegisterRefresh={registerRefresh} />
            )}
          </RequireData>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="medications">
          <ScreenLayoutScrollView>
            <EmptyTab label="Medications" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="orders">
          <RequireData data={patient}>
            {(p) => (
              <OrdersTab
                patient={p}
                onListOptions={setOrdersListOptions}
                onRegisterRefresh={registerRefresh}
              />
            )}
          </RequireData>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="results">
          <ScreenLayoutScrollView>
            <EmptyTab label="Results" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="documents">
          <RequireData data={patient}>
            {(p) => <DocumentsTab patient={p} onRegisterRefresh={registerRefresh} />}
          </RequireData>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="allergies">
          <RequireData data={patient}>
            {(p) => (
              <AllergiesTab patient={p} onRegisterRefresh={registerRefresh} />
            )}
          </RequireData>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="conditions">
          <RequireData data={patient}>
            {(p) => (
              <ConditionsTab patient={p} onRegisterRefresh={registerRefresh} />
            )}
          </RequireData>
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
          <RequireData data={patient}>
            {(p) => <AttachmentsTab patient={p} />}
          </RequireData>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="programs">
          <ScreenLayoutScrollView>
            <EmptyTab label="Programs" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="appointments">
          <RequireData data={patient}>
            {(p) => (
              <AppointmentsTab patient={p} onRegisterRefresh={registerRefresh} />
            )}
          </RequireData>
        </ScreenTabs.Tab>
        <ScreenTabs.Tab name="billing">
          <ScreenLayoutScrollView>
            <EmptyTab label="Billing" />
          </ScreenLayoutScrollView>
        </ScreenTabs.Tab>
      </ScreenLayoutTabs>
      <PatientWorkspace
        items={[
          recordVitalsItem,
          recordAllergyItem,
          recordConditionItem,
          recordDiagnosisItem,
          createOrderItem,
        ].filter((item): item is ActionButtonItem => item !== null)}
      />
    </View>
  );
}

export default withSheetHost(PatientDetailScreen);
