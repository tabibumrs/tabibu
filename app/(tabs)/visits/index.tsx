import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { nav } from "@/lib/navigation";
import { paramsKey } from "@/lib/api/utils";
import { router } from "expo-router";
import {
  ScreenLayoutTabs,
  ScreenTabs,
  ScreenLayoutFlashList,
} from "@/components/screens/screen-layout-tabs";
import {
  useScreenLayout,
  type ScreenLayoutConfig,
  type ScreenFilterConfig,
} from "@/components/screens/screen-layout";
import {
  DataRow,
  DataFooter,
  DataSkeletonRow,
  DataEmptyState,
  type DataRowConfig,
  DataAction,
} from "@/components/ui/data";
import { Alert } from "@/components/ui/alert";
import { toast } from "@/components/ui/toast";
import { forms } from "@/lib/forms/runtime";
import { useVisitsStore } from "@/store/visits-store";
import { useReferenceStore } from "@/store/reference-store";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useTheme } from "@/hooks/use-theme";
import type { Visit } from "@/types/visits";
import type { Patient } from "@/types/patients";
import type { ListOptions } from "@/types/api";
import type { QueryParams } from "@/lib/api/http-client";
import { listName } from "@/lib/format";

/** Tabs by visit status — the same "presetParams implied by the tab, still
 * flows through as a real filter value" pattern as patients/index.tsx's own
 * tabs-by-visit-type. */
const STATUS_TABS: {
  id: string;
  label: string;
  presetParams?: QueryParams;
}[] = [
  { id: "all-visits", label: "All" },
  { id: "status-active", label: "Active", presetParams: { status: "active" } },
  { id: "status-closed", label: "Closed", presetParams: { status: "closed" } },
  {
    id: "status-cancelled",
    label: "Cancelled",
    presetParams: { status: "cancelled" },
  },
];

export default function VisitsScreen() {
  const [listOptions, setListOptions] = useState<ListOptions | null>(null);
  const departments = useReferenceStore((s) => s.departments);
  const visitTypes = useReferenceStore((s) => s.visitTypes);
  const { theme } = useTheme();

  // status is driven by the tabs above, not the filter sheet — hidden here
  // the same way patients/index.tsx hides visit_type_id on its own
  // per-visit-type tabs.
  const filterOverrides = useMemo(
    () => ({
      query: { hidden: false },
      status: { hidden: true },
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

  const sharedFilters: ScreenFilterConfig = useMemo(
    () => ({
      options: listOptions?.filters,
      sortFields: listOptions?.sort_fields,
      fieldOverrides: filterOverrides,
    }),
    [listOptions, filterOverrides],
  );

  // Same GET /visits catalog backs every tab — one filter config, reused.
  const filtersByTab = useMemo(() => {
    const map: Record<string, ScreenFilterConfig> = {};
    for (const tab of STATUS_TABS) map[tab.id] = sharedFilters;
    return map;
  }, [sharedFilters]);

  const refreshFns = useRef<Record<string, () => Promise<void>>>({});
  const registerRefresh = useCallback(
    (tabId: string, fn: () => Promise<void>) => {
      refreshFns.current[tabId] = fn;
    },
    [],
  );

  const [refreshIcon, setRefreshIcon] = useState<
    "arrow.clockwise" | "spin.arrow.clockwise"
  >("arrow.clockwise");

  const config = useMemo<ScreenLayoutConfig>(
    () => ({
      module: "visits",
      title: "Visits",
      subtitle: "Every patient visit",
      backgroundColor: theme === "dark" ? "#000000" : "#FFFFFF",
      maxVisibleActions: 2,
      actions: [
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
      ],
      tabs: STATUS_TABS,
      filters: filtersByTab,
    }),
    [filtersByTab, refreshIcon],
  );

  const tabElements = useMemo(
    () =>
      STATUS_TABS.map((tab) => (
        <ScreenTabs.Tab key={tab.id} name={tab.id}>
          <Visits
            tabId={tab.id}
            presetParams={tab.presetParams}
            onListOptions={setListOptions}
            onRegisterRefresh={registerRefresh}
          />
        </ScreenTabs.Tab>
      )),
    [registerRefresh],
  );

  return <ScreenLayoutTabs config={config}>{tabElements}</ScreenLayoutTabs>;
}

// ── Visits tab ───────────────────────────────────────────────────────────

/** Flat view-model DataRow renders from — Visit plus its patient's name
 * (bulk-resolved via ?include=patient, not one lookup per row) and its
 * visit-type/department names (resolved from reference-store, same
 * convention as visits-tab.tsx's own toVisitRowView). */
interface VisitRowView {
  id: string;
  avatar: { given?: string; family?: string; photoUrl?: string };
  patient_id: string;
  patient_name: string;
  visit_type: string;
  status: string;
  care_setting: string;
  date_started: string;
  department?: string;
  payment_type?: string;
}

function toVisitRowView(
  visit: Visit,
  visitTypes: { id: number; name: string }[],
  departments: { id: number; name: string }[],
  patients: Record<string, Patient>,
): VisitRowView {
  const type = visitTypes.find((t) => t.id === visit.visit_type_id);
  const department = departments.find((d) => d.id === visit.department_id);
  const patient = patients[visit.patient_id];
  return {
    id: String(visit.id),
    patient_id: visit.patient_id,
    avatar: {
      given: patient?.person.given_name,
      family: patient?.person.family_name,
      photoUrl: patient?.person.photo_url,
    },
    patient_name: patient
      ? listName(patient.person.given_name, patient.person.family_name)
      : "Unknown patient",
    visit_type: type?.name ?? "Visit",
    status: visit.status,
    care_setting: visit.care_setting,
    date_started: visit.date_started,
    department: department?.name,
    payment_type: visit.payment_type,
  };
}

const visitRowConfig: DataRowConfig<VisitRowView> = {
  id: { hidden: true },
  avatar: { avatar: true },
  patient_id: { hidden: true },
  patient_name: { pinned: true, bold: true },
  visit_type: { pinned: true, order: 1 },
  status: { type: "status", order: 2 },
  care_setting: { type: "badge", label: "Setting", order: 3 },
  date_started: { type: "datetime", order: 4 },
  department: { label: "Department", additional: true },
  payment_type: { additional: true },
};

const PER_PAGE = 20;

interface VisitsProps {
  tabId: string;
  presetParams?: QueryParams;
  onListOptions: (options: ListOptions) => void;
  onRegisterRefresh?: (tabId: string, refresh: () => Promise<void>) => void;
}

function Visits({
  tabId,
  presetParams,
  onListOptions,
  onRegisterRefresh,
}: VisitsProps) {
  const ctx = useScreenLayout();
  const tabFilterValues = ctx.filterValues[tabId];
  const appliedFilters = useMemo(
    () => ({ ...presetParams, ...tabFilterValues }),
    [presetParams, tabFilterValues],
  );
  // Content, not identity: re-seeding the same filters (a tab switch
  // re-applying its preset) yields a new object with identical values,
  // which must not refetch and tear the list down to skeletons again.
  const filtersKey = paramsKey(appliedFilters);
  const fetchVisits = useVisitsStore((s) => s.fetchVisits);
  const updateVisit = useVisitsStore((s) => s.updateVisit);
  const visitTypes = useReferenceStore((s) => s.visitTypes);
  const departments = useReferenceStore((s) => s.departments);
  const { md } = useBreakpoint();

  // See patients/index.tsx's Patients() for why this reads tabFilterValues
  // directly rather than appliedFilters (which also carries the tab's own
  // presetParams, always non-empty).
  const filtersApplied = Object.keys(tabFilterValues ?? {}).length > 0;
  function clearFilters() {
    const keys = Object.keys(tabFilterValues ?? {});
    if (keys.length === 0) return;
    ctx.setFilterValues(tabId, {});
    const routerParams: Record<string, undefined> = {};
    for (const key of keys) routerParams[key] = undefined;
    router.setParams(routerParams);
  }

  const [visits, setVisits] = useState<Visit[]>([]);
  const [patients, setPatients] = useState<Record<string, Patient>>({});
  const [listOptions, setLocalListOptions] = useState<ListOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load(page = 1, per_page = PER_PAGE, showLoading = true) {
    if (showLoading) setLoading(true);
    return await fetchVisits({
      ...appliedFilters,
      page,
      per_page,
      include: "patient",
    })
      .then((res) => {
        if (res.ok) {
          setVisits(res.data.data);
          setLocalListOptions(res.data.options);
          onListOptions(res.data.options);
          setPatients(
            (res.data.included?.patient as
              Record<string, Patient> | undefined) ?? {},
          );
        }
      })
      .finally(() => {
        if (showLoading) setLoading(false);
      });
  }

  useEffect(() => {
    // Deferred via microtask — load's first line synchronously calls
    // setLoading inside this effect, same reasoning as patients/index.tsx.
    queueMicrotask(load);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchVisits, filtersKey, onListOptions]);

  function handleRefresh(): Promise<void> {
    setRefreshing(true);
    return load(1, listOptions?.meta.per_page ?? PER_PAGE, false).finally(() =>
      setRefreshing(false),
    );
  }

  useEffect(() => {
    onRegisterRefresh?.(tabId, handleRefresh);
  });

  const listData: (Visit | null)[] = loading
    ? Array.from({ length: md ? 10 : 8 }, () => null)
    : visits;

  const Actions: DataAction<VisitRowView>[] = [
    {
      label: (data) => (data.status === "active" ? "End visit" : "Start visit"),
      icon: (data) =>
        data.status === "active" ? "xmark.circle" : "play.circle",
      onPress: (data) => {
        if (data.status !== "active") {
          forms.open("visits.start-visit", { patientId: data.patient_id });
          return;
        }
        Alert.alert("End this visit?", "This closes the visit.", [
          { text: "Cancel", style: "cancel" },
          {
            text: "End Visit",
            style: "destructive",
            onPress: async () => {
              const res = await updateVisit(Number(data.id), {
                status: "closed",
              });
              if (!res.ok) {
                toast.error("Couldn't end the visit", {
                  description: res.error,
                  duration: 8000,
                });
                return;
              }
              handleRefresh();
            },
          },
        ]);
      },
      primary: true,
      variant: (data) => (data.status === "active" ? "destructive" : "default"),
    },
    {
      label: "Change department",
      icon: "building.2",
      onPress: (data) =>
        forms.open("visits.change-department", { visitId: data.id }),
    },
    {
      label: "Change priority",
      icon: "flag",
      onPress: (data) =>
        forms.open("patients.change-queue-priority", {
          visitId: data.id,
          patientId: data.patient_id,
        }),
    },
  ];

  return (
    <ScreenLayoutFlashList<Visit | null>
      data={listData}
      keyExtractor={(v, i) => (v ? String(v.id) : `skeleton-${i}`)}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      renderItem={({ item }) =>
        item ? (
          <DataRow<VisitRowView>
            key={item.id}
            id={String(item.id)}
            data={toVisitRowView(item, visitTypes, departments, patients)}
            config={visitRowConfig}
            onPress={() =>
              nav.patient(item.patient_id)
            }
            actions={Actions}
          />
        ) : (
          <DataSkeletonRow />
        )
      }
      ListEmptyComponent={
        loading ? null : (
          <DataEmptyState
            filtered={filtersApplied}
            onClearFilters={clearFilters}
            icon="doc.text"
            title="No visits yet"
            description="Visits will appear here as patients are seen."
          />
        )
      }
      ListFooterComponent={
        <DataFooter
          meta={listOptions?.meta}
          onPageChange={(page) =>
            load(page, listOptions?.meta.per_page ?? PER_PAGE)
          }
          onPerPageChange={(perPage) => load(1, perPage)}
        />
      }
    />
  );
}
