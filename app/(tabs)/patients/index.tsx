import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { router } from "expo-router";
import {
  ScreenLayoutTabs,
  ScreenTabs,
  ScreenLayoutFlashList,
} from "@/components/screens/screen-layout-tabs";
import { MorphingContainer } from "@/components/ui/morphing-container";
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
import { usePatientsStore, EMPTY_PATIENTS } from "@/store/patients-store";
import { useReferenceStore } from "@/store/reference-store";
import { useVisitsStore } from "@/store/visits-store";
import { Alert } from "@/components/ui/alert";
import { toast } from "@/components/ui/toast";
import type { Patient } from "@/types/patients";
import type { Visit } from "@/types/visits";
import type { ListOptions } from "@/types/api";
import type { QueryParams } from "@/lib/api/http-client";
import { coreParamsKey } from "@/lib/api/utils";
import { ageFromBirthdate, listName } from "@/lib/format";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useThemeMode } from "@/hooks/use-theme";

export default function PatientsScreen() {
  // fetchPatients only writes the store's listOptions for an unfiltered
  // request, so it's populated here by whichever tab's Patients() resolves
  // first instead (see onListOptions below) — needed since a shared link
  // can land directly on a visit-type tab.
  const [listOptions, setListOptions] = useState<ListOptions | null>(
    () => usePatientsStore.getState().listOptions, // opportunistic seed
  );
  const departments = useReferenceStore((s) => s.departments);
  const visitTypes = useReferenceStore((s) => s.visitTypes);
  const identifierTypes = useReferenceStore((s) => s.identifierTypes);
  const { mode } = useThemeMode();
  const activeVisitTypes = useMemo(
    () => visitTypes.filter((vt) => !vt.retired),
    [visitTypes],
  );

  // Filter fields whose value is an id/code the user shouldn't have to
  // guess — resolved to a Select of pre-fetched reference options instead
  // of the raw text/number input `buildFilterFields` would otherwise infer
  // from the filter's own "string"/"int" type.
  const filterOverrides = useMemo(
    () => ({
      query: { hidden: false },
      identifier_type: {
        type: "select" as const,
        order: 1,
        options: identifierTypes.map((t) => ({
          label: t.name,
          value: t.name,
        })),
      },
      identifier: { order: 2 },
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
      include_voided: {
        order: 999,
        type: "boolean" as const,
        defaultValue: false,
      },
    }),
    [identifierTypes, visitTypes, departments],
  );

  // Same catalog for every tab — one backend endpoint (GET /patients), not
  // a distinct one per tab.
  const sharedFilters: ScreenFilterConfig = useMemo(
    () => ({
      options: listOptions?.filters,
      sortFields: listOptions?.sort_fields,
      fieldOverrides: filterOverrides,
    }),
    [listOptions, filterOverrides],
  );

  // "All Patients" keeps visit_type_id as a normal, user-selectable filter
  // field; each visit-type tab hides it, since which visit type is already
  // implied by being on that tab (its value still flows through — hiding
  // only affects rendering, not the underlying field/value).
  const filtersByTab = useMemo(() => {
    const map: Record<string, ScreenFilterConfig> = {
      "all-patients": sharedFilters,
    };
    for (const vt of activeVisitTypes) {
      map[`visit-type-${vt.id}`] = {
        ...sharedFilters,
        fieldOverrides: {
          ...filterOverrides,
          visit_type_id: { ...filterOverrides.visit_type_id, hidden: true },
        },
      };
    }
    return map;
  }, [sharedFilters, filterOverrides, activeVisitTypes]);

  // Each mounted Patients() registers its own handleRefresh here so the
  // header's "Refresh" action can fan out to every tab without needing to
  // know the active tab from outside the ScreenLayout provider.
  const refreshFns = useRef<Record<string, () => Promise<void>>>({});
  const registerRefresh = useCallback(
    (tabId: string, fn: () => Promise<void>) => {
      refreshFns.current[tabId] = fn;
    },
    [],
  );

  // Swapping the icon name to "spin.arrow.clockwise" while a refresh is in
  // flight is what makes IconSymbol animate it (see its own doc comment) —
  // ScreenActionsRow/IconSlot own no animation state themselves.
  const [refreshIcon, setRefreshIcon] = useState<
    "arrow.clockwise" | "spin.arrow.clockwise"
  >("arrow.clockwise");

  const config = useMemo<ScreenLayoutConfig>(
    () => ({
      module: "patients",
      title: "Patients",
      subtitle: "Manage patient records",
      maxVisibleActions: 3,
      backgroundColor: mode === "dark" ? "#000000" : "#FFFFFF",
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
        {
          label: "New Patient",
          icon: "person.badge.plus",
          onPress: () => forms.open("patients.register"),
        },
      ],
      tabs: [
        { id: "all-patients", label: "All Patients" },
        ...activeVisitTypes.map((vt) => ({
          id: `visit-type-${vt.id}`,
          label: vt.name,
          presetParams: { visit_type_id: vt.id },
        })),
      ],
      filters: filtersByTab,
    }),
    [activeVisitTypes, filtersByTab, refreshIcon, mode],
  );

  // Memoized on activeVisitTypes only so these elements (and each tab's
  // presetParams) stay referentially stable across unrelated re-renders —
  // otherwise every tab's fetch effect would see a "changed" filter and
  // refetch, cascading across tabs.
  const tabElements = useMemo(
    () => [
      <ScreenTabs.Tab key="all-patients" name="all-patients">
        <Patients
          tabId="all-patients"
          onListOptions={setListOptions}
          onRegisterRefresh={registerRefresh}
        />
      </ScreenTabs.Tab>,
      ...activeVisitTypes.map((vt) => (
        <ScreenTabs.Tab key={vt.id} name={`visit-type-${vt.id}`}>
          <Patients
            tabId={`visit-type-${vt.id}`}
            presetParams={{ visit_type_id: vt.id }}
            onListOptions={setListOptions}
            onRegisterRefresh={registerRefresh}
          />
        </ScreenTabs.Tab>
      )),
    ],
    // registerRefresh is a stable useCallback ([] deps) — safe to omit,
    // same treatment as setListOptions (a useState setter) below.
    [activeVisitTypes, registerRefresh],
  );

  return <ScreenLayoutTabs config={config}>{tabElements}</ScreenLayoutTabs>;
}

// ── Patients tab ─────────────────────────────────────────────────────────────

/** Flat view-model DataRow renders from — Patient + its nested Person
 * flattened into one object (see data-row.tsx's doc comment); avatar/name/
 * subtitle are pre-computed here since DataRow expects them already
 * assembled. */
interface PatientRowData {
  id: string;
  avatar: { given?: string; family?: string; photoUrl?: string };
  name: string;
  subtitle: string;
  primary_phone?: string;
  blood_group?: string;
  created_at: string;
  email?: string;
  alt_phone?: string;
}

function toPatientRowData(patient: Patient): PatientRowData {
  const person = patient.person;
  const age = ageFromBirthdate(person.birthdate);
  const sexLabel = person.sex.charAt(0).toUpperCase() + person.sex.slice(1);
  return {
    id: patient.id,
    avatar: {
      given: person.given_name,
      family: person.family_name,
      photoUrl: person.photo_url,
    },
    name: listName(person.given_name, person.family_name),
    subtitle: age != null ? `${sexLabel} · ${age}y` : sexLabel,
    primary_phone: person.primary_phone,
    blood_group: patient.blood_group,
    created_at: patient.created_at,
    email: person.email,
    alt_phone: person.alt_phone,
  };
}

// Static — doesn't depend on component state/props, so it's declared once
// at module scope rather than recreated (or memoized) every render.
const patientRowConfig: DataRowConfig<PatientRowData> = {
  id: { hidden: true },
  avatar: { avatar: true },
  name: { pinned: true, bold: true },
  subtitle: { pinned: true },
  primary_phone: { label: "Phone", order: 1 },
  blood_group: { type: "badge", label: "Blood group", order: 2 },
  created_at: { type: "date", label: "Registered", order: 3 },
  email: { additional: true },
  alt_phone: { label: "Alternate phone", additional: true },
};

// Backend-wide default (`pkg/listquery.DefaultPerPage`) — matches
// DataFooter's own PER_PAGE_OPTIONS first entry.
const PER_PAGE = 20;

interface PatientListRowProps {
  item: Patient | null;
  onPress: () => void;
  actions: DataAction<PatientRowData>[];
}

/**
 * Cross-fades a row's skeleton↔real-data swap via MorphingContainer instead
 * of the abrupt pop a plain `item ? <DataRow/> : <DataSkeletonRow/>` ternary
 * gives — FlashList v2 recycles (not remounts) each cell's own mounted tree
 * across a data change, so this component instance genuinely persists
 * across that swap and gets a real transition, not just a first-paint snap.
 *
 * MorphingContainer sizes each Item off its own intrinsic content, measured
 * from an *unconstrained* absolute box — fine for height (a row's height
 * legitimately differs skeleton vs. real, and should animate), but a list
 * row's *width* needs to span the full row (for truncation, trailing
 * content, and the tap target), which an unconstrained box can't resolve on
 * its own. So width is measured here, on the outer (normally-flowed, full
 * width) wrapper, and handed down explicitly to both Items instead.
 */
function PatientListRow({ item, onPress, actions }: PatientListRowProps) {
  const [width, setWidth] = useState<number | null>(null);

  function handleLayout(e: LayoutChangeEvent) {
    const w = e.nativeEvent.layout.width;
    setWidth((prev) => (prev === w ? prev : w));
  }

  const skeletonRow = <DataSkeletonRow />;
  const dataRow = item ? (
    <DataRow<PatientRowData>
      key={item.id}
      id={item.id}
      data={toPatientRowData(item)}
      config={patientRowConfig}
      onPress={onPress}
      actions={actions}
      avatarVariant="people"
    />
  ) : null;

  // Nothing to morph between yet — first layout pass, or width somehow
  // never resolves (shouldn't happen inside a FlashList row, but falling
  // back to the plain row rather than rendering nothing is the safe choice).
  if (width == null) {
    return <View onLayout={handleLayout}>{item ? dataRow : skeletonRow}</View>;
  }

  return (
    <View onLayout={handleLayout}>
      <MorphingContainer
        value={item ? "data" : "skeleton"}
        animation="fade-in"
        className="p-0"
      >
        <MorphingContainer.Item value="skeleton">
          <View style={{ width }}>{skeletonRow}</View>
        </MorphingContainer.Item>
        <MorphingContainer.Item value="data">
          <View style={{ width }}>{dataRow}</View>
        </MorphingContainer.Item>
      </MorphingContainer>
    </View>
  );
}

interface PatientsProps {
  tabId: string;
  /** Fixed baseline params for this tab, passed directly rather than via
   * ctx.filterValues[tabId] — every tab mounts eagerly, so a visit-type tab
   * can fetch before it's ever selected. */
  presetParams?: QueryParams;
  /** Reports this tab's fetched catalog up to PatientsScreen, which builds
   * config.filters from whichever tab resolves first. */
  onListOptions: (options: ListOptions) => void;
  /** Registers this tab's handleRefresh with PatientsScreen so the header's
   * "Refresh" action can fan out to every mounted tab. */
  onRegisterRefresh?: (tabId: string, refresh: () => Promise<void>) => void;
}

function Patients({
  tabId,
  presetParams,
  onListOptions,
  onRegisterRefresh,
}: PatientsProps) {
  const ctx = useScreenLayout();
  // Pulled out before the memo below since a computed member expression
  // can't go in a dependency array — without this the memo only re-ran when
  // ctx.filterValues changed identity, not when tabId did.
  const tabFilterValues = ctx.filterValues[tabId];
  // Preset is the base; whatever's been applied via the filter sheet (or
  // committed search) for this tab is layered on top.
  const appliedFilters = useMemo(
    () => ({ ...presetParams, ...tabFilterValues }),
    [presetParams, tabFilterValues],
  );
  const fetchPatients = usePatientsStore((s) => s.fetchPatients);
  const { md } = useBreakpoint();

  // Whether this tab has any applied filter (including a committed search
  // query, which screen-header-row.tsx also writes into filterValues) —
  // drives which action the empty state's Content button offers below.
  const filtersApplied = Object.keys(tabFilterValues ?? {}).length > 0;

  // Clears every key currently applied for this tab, both from context (what
  // Patients() itself reads) and from the URL (what a shared link/back-nav
  // would otherwise restore) — same two writes ScreenFilterSheet's own
  // apply() makes, just resetting to nothing instead of a new draft.
  function clearFilters() {
    const keys = Object.keys(tabFilterValues ?? {});
    if (keys.length === 0) return;
    ctx.setFilterValues(tabId, {});
    const routerParams: Record<string, undefined> = {};
    for (const key of keys) routerParams[key] = undefined;
    router.setParams(routerParams);
  }

  // Keys into the store's cache by filter identity (see coreParamsKey's doc
  // comment), collapsing page/sort/include variations into one slot — keeps
  // every tab realtime-live via the store's update handler and lets
  // switching tabs render instantly from cache.
  const listKey = coreParamsKey(appliedFilters);
  const entry = usePatientsStore((s) => s.lists[listKey]);
  const patients = entry?.data ?? EMPTY_PATIENTS;
  const listOptions = entry?.options ?? null;

  // Opportunistic seed: skip the loading flash if this tab's key is already
  // cached from earlier this session, while still refetching below to
  // confirm it's current.
  const [loading, setLoading] = useState(
    () => !usePatientsStore.getState().lists[listKey],
  );
  const [refreshing, setRefreshing] = useState(false);

  // Bulk-resolved via ?include=active_visit — one query for the page, not
  // one per row — and kept page-scoped/local rather than written into the
  // shared patients store.
  const [activeVisits, setActiveVisits] = useState<Record<string, Visit>>({});

  // `showLoading` defaults on so mount/pagination get skeleton feedback;
  // pull-to-refresh opts out since it has its own spinner and toggling
  // `loading` too would flicker skeleton rows underneath it.
  async function load(page = 1, per_page = PER_PAGE, showLoading = true) {
    if (showLoading) setLoading(true);
    return await fetchPatients({
      ...appliedFilters,
      page,
      per_page,
      include: "active_visit",
    })
      .then((res) => {
        if (res.ok) {
          // fetchPatients already wrote this tab's own lists[listKey] entry
          // into the shared store (read reactively above) — no local copy
          // needed for any tab.
          onListOptions(res.data.options);
          setActiveVisits(
            (res.data.included?.active_visit as
              Record<string, Visit> | undefined) ?? {},
          );
        }
      })
      .finally(() => {
        if (showLoading) setLoading(false);
      });
  }

  // Fires on mount and when this tab's applied filters actually change
  // (reference-stable otherwise, see tabElements above), resetting to page
  // 1 — pull-to-refresh (below) is the deliberate re-fetch path that
  // doesn't go through this.
  useEffect(() => {
    // Deferred via microtask because load's first line synchronously calls
    // setLoading inside this effect — moves it outside the effect's own
    // synchronous body without any observable delay.
    queueMicrotask(load);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchPatients, appliedFilters, onListOptions]);

  async function handleRefresh() {
    setRefreshing(true);
    return await load(1, listOptions?.meta.per_page ?? PER_PAGE, false).finally(
      () => setRefreshing(false),
    );
  }

  // Re-registers on every render so PatientsScreen always holds this tab's
  // latest closure — a ref assignment is cheap enough to skip a dependency
  // array.
  useEffect(() => {
    onRegisterRefresh?.(tabId, handleRefresh);
  });

  // While loading, an array of nulls drives the same list/renderItem
  // (swapping in DataSkeletonRow) instead of swapping out the whole list
  // region, which would drop FlashList's own padding/background chrome.
  const listData: (Patient | null)[] = loading
    ? Array.from({ length: md ? 10 : 8 }, () => null)
    : patients;

  const deletePatient = (id: string) => {};
  const restrictResource = (id: string) => {};
  const updateVisit = useVisitsStore((s) => s.updateVisit);

  const Actions: DataAction<PatientRowData>[] = [
    {
      label: (data) => (activeVisits[data.id] ? "End visit" : "Start visit"),
      icon: (data) => (activeVisits[data.id] ? "xmark.circle" : "play.circle"),
      onPress: (data) => {
        const visit = activeVisits[data.id];
        if (!visit) {
          forms.open("visits.start-visit", { patientId: data.id });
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
                const res = await updateVisit(visit.id, { status: "closed" });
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
          ],
        );
      },
      primary: true,
      variant: (data) => (activeVisits[data.id] ? "destructive" : "default"),
    },
    {
      label: "Restrict access",
      icon: "lock.fill",
      onPress: (patient) => restrictResource(patient.id),
    },
    {
      label: "Delete",
      icon: "trash",
      onPress: (patient) => deletePatient(patient.id),
      variant: "destructive",
    },
  ];

  return (
    <ScreenLayoutFlashList<Patient | null>
      data={listData}
      keyExtractor={(p, i) => p?.id ?? `skeleton-${i}`}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      renderItem={({ item }) => (
        <PatientListRow
          item={item}
          onPress={() => {
            if (!item) return;
            router.push({
              pathname: "/patients/[id]",
              params: {
                id: item.id,
                name: `${item.person.given_name} ${item.person.family_name}`,
              },
            });
          }}
          actions={Actions}
        />
      )}
      ListEmptyComponent={
        loading ? null : (
          <DataEmptyState
            filtered={filtersApplied}
            onClearFilters={clearFilters}
            icon="person.2.fill"
            title="No patients yet"
            description="Get started by adding your first patient."
            action={{
              label: "New patient",
              icon: "person.badge.plus",
              onPress: () => forms.open("patients.register"),
            }}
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
