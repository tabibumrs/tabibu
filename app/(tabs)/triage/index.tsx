import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { forms } from "@/lib/forms/runtime";
import { formatLabel, enumOptions } from "@/lib/forms";
import { usePatientsStore } from "@/store/patients-store";
import { useReferenceStore } from "@/store/reference-store";
import type { Patient, PatientQueueEntry } from "@/types/patients";
import type { Department } from "@/types/admin";
import type { ListOptions } from "@/types/api";
import type { QueryParams } from "@/lib/api/http-client";
import { listName, waitSince } from "@/lib/format";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useTheme } from "@/hooks/use-theme";

export default function TriageScreen() {
  const [listOptions, setListOptions] = useState<ListOptions | null>(null);
  const departments = useReferenceStore((s) => s.departments);
  const enums = useReferenceStore((s) => s.enums);
  const { theme } = useTheme();

  // Real triage_priority_enum values ("emergency"/"urgent"/"not_urgent") —
  // same GET /enums flat catalog reference-store already fetches, mirroring
  // how patients/index.tsx derives its tabs from visitTypes.
  const priorities = useMemo(() => enums.triage_priority ?? [], [enums]);
  const activeDepartments = useMemo(
    () => departments.filter((d) => d.is_active && !d.retired),
    [departments],
  );

  const filterOverrides = useMemo(
    () => ({
      department_id: {
        type: "select" as const,
        options: activeDepartments.map((d) => ({
          label: d.name,
          value: String(d.id),
        })),
      },
      priority: {
        type: "select" as const,
        options: enumOptions(priorities),
      },
    }),
    [activeDepartments, priorities],
  );

  // Same catalog for every tab — one backend endpoint (GET /patients/queue).
  const sharedFilters: ScreenFilterConfig = useMemo(
    () => ({
      options: listOptions?.filters,
      sortFields: listOptions?.sort_fields,
      fieldOverrides: filterOverrides,
    }),
    [listOptions, filterOverrides],
  );

  // "All" keeps priority as a normal, user-selectable filter field; each
  // priority tab hides it, since which priority is already implied by being
  // on that tab (its value still flows through — hiding only affects
  // rendering, not the underlying field/value).
  const filtersByTab = useMemo(() => {
    const map: Record<string, ScreenFilterConfig> = {
      "all-queue": sharedFilters,
    };
    for (const p of priorities) {
      map[`priority-${p}`] = {
        ...sharedFilters,
        fieldOverrides: {
          ...filterOverrides,
          priority: { ...filterOverrides.priority, hidden: true },
        },
      };
    }
    return map;
  }, [sharedFilters, filterOverrides, priorities]);

  // Each mounted TriageQueue() instance registers its own `handleRefresh`
  // here — see patients/index.tsx's identical refreshFns/registerRefresh
  // for why (the tab view mounts every tab's body eagerly).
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
      module: "triage",
      title: "Triage Queue",
      subtitle: "Patients currently queued",
      backgroundColor: theme === "dark" ? "#000000" : "#FFFFFF",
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
      tabs: [
        { id: "all-queue", label: "All" },
        ...priorities.map((p) => ({
          id: `priority-${p}`,
          label: formatLabel(p),
          presetParams: { priority: p },
        })),
      ],
      filters: filtersByTab,
    }),
    [priorities, filtersByTab, refreshIcon],
  );

  // Memoized keyed only on `priorities` (+ the stable registerRefresh) so
  // these elements — and each priority tab's presetParams object — stay
  // referentially stable across an unrelated re-render, same reasoning as
  // patients/index.tsx's own tabElements.
  const tabElements = useMemo(
    () => [
      <ScreenTabs.Tab key="all-queue" name="all-queue">
        <TriageQueue
          tabId="all-queue"
          onListOptions={setListOptions}
          onRegisterRefresh={registerRefresh}
        />
      </ScreenTabs.Tab>,
      ...priorities.map((p) => (
        <ScreenTabs.Tab key={p} name={`priority-${p}`}>
          <TriageQueue
            tabId={`priority-${p}`}
            presetParams={{ priority: p }}
            onListOptions={setListOptions}
            onRegisterRefresh={registerRefresh}
          />
        </ScreenTabs.Tab>
      )),
    ],
    [priorities, registerRefresh],
  );

  return <ScreenLayoutTabs config={config}>{tabElements}</ScreenLayoutTabs>;
}

// ── Queue tab ────────────────────────────────────────────────────────────

/** Flat view-model DataRow renders from — PatientQueueEntry + the matched
 * patient's Person flattened into one object, same shape-adaptation
 * patients/index.tsx's PatientRowData does. */
interface QueueRowData {
  id: number;
  patient_id: string;
  avatar: { given?: string; family?: string; photoUrl?: string };
  name: string;
  subtitle: string;
  ticket_number?: string;
  priority: string;
  wait: string;
  department?: string;
}

function toQueueRowData(
  entry: PatientQueueEntry,
  patients: Patient[],
  departments: Department[],
): QueueRowData {
  const person = patients.find((p) => p.id === entry.patient_id)?.person;
  const department = departments.find((d) => d.id === entry.department_id);
  return {
    id: entry.id,
    patient_id: entry.patient_id,
    avatar: {
      given: person?.given_name,
      family: person?.family_name,
      photoUrl: person?.photo_url,
    },
    name: listName(person?.given_name, person?.family_name),
    subtitle: entry.service,
    ticket_number: entry.ticket_number,
    priority: entry.priority,
    wait: waitSince(new Date(entry.created_at).getTime()),
    department: department?.name,
  };
}

// Static — doesn't depend on component state/props, declared once at module
// scope rather than recreated (or memoized) every render.
const queueRowConfig: DataRowConfig<QueueRowData> = {
  id: { hidden: true },
  patient_id: { hidden: true },
  avatar: { avatar: true },
  name: { pinned: true, bold: true },
  subtitle: { pinned: true },
  ticket_number: { label: "Ticket", order: 1 },
  priority: { type: "status", label: "Priority", order: 2 },
  wait: { label: "Waiting", order: 3 },
  department: { label: "Department", additional: true },
};

// Backend-wide default (`pkg/listquery.DefaultPerPage`) — matches
// DataFooter's own PER_PAGE_OPTIONS first entry.
const PER_PAGE = 20;

interface TriageQueueProps {
  tabId: string;
  /** Fixed baseline params implied by this tab (a priority tab's own
   * `priority`) — passed directly rather than relying on it already being
   * seeded into ctx.filterValues[tabId], since every tab's body mounts
   * eagerly (not just the active one). */
  presetParams?: QueryParams;
  /** Reports this tab's own fetched catalog up to TriageScreen, which builds
   * the shared config.filters from whichever tab's fetch resolves first. */
  onListOptions: (options: ListOptions) => void;
  /** Registers this tab's own `handleRefresh` with TriageScreen, which the
   * header's "Refresh" action fans out to every mounted tab. */
  onRegisterRefresh?: (tabId: string, refresh: () => Promise<void>) => void;
}

function TriageQueue({
  tabId,
  presetParams,
  onListOptions,
  onRegisterRefresh,
}: TriageQueueProps) {
  const ctx = useScreenLayout();
  const tabFilterValues = ctx.filterValues[tabId];
  const appliedFilters = useMemo(
    () => ({ ...presetParams, ...tabFilterValues }),
    [presetParams, tabFilterValues],
  );
  const fetchQueue = usePatientsStore((s) => s.fetchQueue);
  // GET /patients/queue has no store-level cache (unlike fetchPatients) —
  // each tab holds its own fetched page locally, same shape as
  // store/patients-store.ts's own fetchQueue doc comment describes.
  const patients = usePatientsStore((s) => s.patients);
  const departments = useReferenceStore((s) => s.departments);
  const { md } = useBreakpoint();

  const filtersApplied = Object.keys(tabFilterValues ?? {}).length > 0;
  function clearFilters() {
    const keys = Object.keys(tabFilterValues ?? {});
    if (keys.length === 0) return;
    ctx.setFilterValues(tabId, {});
    const routerParams: Record<string, undefined> = {};
    for (const key of keys) routerParams[key] = undefined;
    router.setParams(routerParams);
  }

  const [entries, setEntries] = useState<PatientQueueEntry[]>([]);
  const [pageOptions, setPageOptions] = useState<ListOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load(page = 1, per_page = PER_PAGE, showLoading = true) {
    if (showLoading) setLoading(true);
    return await fetchQueue({ ...appliedFilters, page, per_page })
      .then((res) => {
        if (res.ok) {
          setEntries(res.data.data);
          setPageOptions(res.data.options);
          onListOptions(res.data.options);
        }
      })
      .finally(() => {
        if (showLoading) setLoading(false);
      });
  }

  // Fires on mount and whenever this tab's own applied filters actually
  // change — deferred one microtask for the same reason
  // patients/index.tsx's Patients() defers its own `load` call.
  useEffect(() => {
    queueMicrotask(load);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchQueue, appliedFilters, onListOptions]);

  async function handleRefresh() {
    setRefreshing(true);
    return await load(1, pageOptions?.meta.per_page ?? PER_PAGE, false).finally(
      () => setRefreshing(false),
    );
  }

  // Re-registers on every render so TriageScreen always holds this tab's
  // latest closure — see patients/index.tsx's identical comment.
  useEffect(() => {
    onRegisterRefresh?.(tabId, handleRefresh);
  });

  const listData: (PatientQueueEntry | null)[] = loading
    ? Array.from({ length: md ? 10 : 8 }, () => null)
    : entries;

  const Actions: DataAction<QueueRowData>[] = [
    {
      label: "Check Vitals",
      icon: "heart.text.square",
      onPress: (data) =>
        forms.open("clinical.collect-vitals", { patientId: data.patient_id }),
      primary: true,
    },
  ];

  return (
    <ScreenLayoutFlashList<PatientQueueEntry | null>
      data={listData}
      keyExtractor={(e, i) => (e ? String(e.id) : `skeleton-${i}`)}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      renderItem={({ item }) => {
        if (!item) return <DataSkeletonRow />;
        const data = toQueueRowData(item, patients, departments);
        return (
          <DataRow<QueueRowData>
            key={item.id}
            id={String(item.id)}
            data={data}
            config={queueRowConfig}
            onPress={() =>
              router.push({
                pathname: "/patients/[id]",
                params: { id: data.patient_id, name: data.name },
              })
            }
            actions={Actions}
          />
        );
      }}
      ListEmptyComponent={
        loading ? null : (
          <DataEmptyState
            filtered={filtersApplied}
            onClearFilters={clearFilters}
            icon="heart.text.square"
            title="No patients queued"
            description="Patients will appear here as they're triaged."
          />
        )
      }
      ListFooterComponent={
        <DataFooter
          meta={pageOptions?.meta}
          onPageChange={(page) =>
            load(page, pageOptions?.meta.per_page ?? PER_PAGE)
          }
          onPerPageChange={(perPage) => load(1, perPage)}
        />
      }
    />
  );
}
