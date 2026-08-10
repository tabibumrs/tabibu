import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, Text } from "react-native";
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

export default function PatientsScreen() {
  // Lifted out of the store: store/patients-store.ts's fetchPatients only
  // writes the global listOptions field for an unfiltered request — a
  // visit-type tab's request always carries its own preset visit_type_id,
  // so it would never populate it, and a shared link landing directly on a
  // visit-type tab might mean the "all-patients" tab's body never even
  // mounts. Populated instead by whichever tab's Patients() resolves first
  // (see onListOptions below) — the .filters/.sort_fields catalog is
  // identical regardless of which params a given request carried, so it
  // doesn't matter which tab reports it.
  const [listOptions, setListOptions] = useState<ListOptions | null>(
    () => usePatientsStore.getState().listOptions, // opportunistic seed
  );
  const departments = useReferenceStore((s) => s.departments);
  const visitTypes = useReferenceStore((s) => s.visitTypes);
  const identifierTypes = useReferenceStore((s) => s.identifierTypes);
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
      include_voided: { order: 999 },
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

  // Each mounted Patients() instance registers its own `handleRefresh` here
  // (see registerRefresh below) — the tab view mounts every tab's body
  // eagerly (not just the active one, per tabElements' own comment), so
  // "Refresh" presses every registered tab's own refresh rather than
  // needing to know which one is currently active from outside the
  // ScreenLayout provider (config is built above that provider's scope).
  // Promise-returning (not just void) is what lets this screen know when to
  // stop the icon spinning below — see refreshIcon's own comment.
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

  const config = useMemo<ScreenLayoutConfig>(
    () => ({
      module: "patients",
      title: "Patients",
      subtitle: "Manage patient records",
      maxVisibleActions: 3,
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
    [activeVisitTypes, filtersByTab, refreshIcon],
  );

  // Memoized (keyed only on activeVisitTypes, not on config/listOptions) so
  // these elements — and each visit-type tab's presetParams object — stay
  // referentially stable across a PatientsScreen re-render caused by
  // something unrelated (e.g. a Patients() instance reporting its
  // listOptions back up via setListOptions below). Without this, every
  // Patients() instance would receive a brand-new presetParams object on
  // every such render, making its own fetch-triggering effect think its
  // filters changed and refetch — cascading into every tab refetching every
  // time any one tab's fetch resolves. A single flat array (not a static
  // child + a mapped array as siblings) also matches
  // ScreenLayoutTabsProps.children's ReactElement[] type.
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

/**
 * Flat view-model DataRow renders from — Patient + its nested Person
 * flattened into one object, the same shape-adaptation every DataRow call
 * site does (see components/ui/data/data-row.tsx's own migration-proof
 * doc comment). `avatar`/`name`/`subtitle` are computed here rather than
 * left for DataRow to derive, matching how `pinned`/`avatar` fields always
 * expect an already-assembled value.
 */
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
  allergy_status?: string;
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
    allergy_status: patient.allergy_status || undefined,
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
  allergy_status: { label: "Allergies", additional: true },
};

// Backend-wide default (`pkg/listquery.DefaultPerPage`) — matches
// DataFooter's own PER_PAGE_OPTIONS first entry.
const PER_PAGE = 20;

interface PatientsProps {
  tabId: string;
  /** Fixed baseline params implied by this tab (e.g. a visit-type tab's own
   * visit_type_id) — passed directly rather than relying on it having
   * already been seeded into ctx.filterValues[tabId], since the tab view
   * mounts every tab's body eagerly (not just the active one), so a
   * visit-type tab's own Patients() can fire its first fetch before the
   * user has ever actually switched to it. */
  presetParams?: QueryParams;
  /** Reports this tab's own fetched catalog up to PatientsScreen, which
   * builds the shared config.filters from whichever tab's fetch resolves
   * first — see the comment on PatientsScreen's own listOptions state. */
  onListOptions: (options: ListOptions) => void;
  /** Registers this tab's own `handleRefresh` with PatientsScreen, which the
   * header's "Refresh" action (no pull-to-refresh gesture on web) fans out
   * to every mounted tab — see the comment on PatientsScreen's own
   * refreshFns ref. */
  onRegisterRefresh?: (tabId: string, refresh: () => Promise<void>) => void;
}

function Patients({
  tabId,
  presetParams,
  onListOptions,
  onRegisterRefresh,
}: PatientsProps) {
  const ctx = useScreenLayout();
  // Preset is the base; whatever's been applied via the filter sheet (or
  // committed search) for this tab is layered on top.
  const appliedFilters = useMemo(
    () => ({ ...presetParams, ...ctx.filterValues[tabId] }),
    [presetParams, ctx.filterValues[tabId]],
  );
  const fetchPatients = usePatientsStore((s) => s.fetchPatients);
  const { md } = useBreakpoint();

  // Every tab (unfiltered or filtered) reads its own slot of
  // store/patients-store.ts's keyed `lists` cache, keyed by this tab's own
  // filter identity — collapsing page/per_page/sort/include variations
  // into the same slot (see coreParamsKey's own doc comment). This makes
  // every tab realtime-live via the store's "patients.updates" handler,
  // not just the unfiltered one, and lets switching back to a
  // already-fetched tab render instantly from cache.
  const listKey = coreParamsKey(appliedFilters);
  const entry = usePatientsStore((s) => s.lists[listKey]);
  const patients = entry?.data ?? EMPTY_PATIENTS;
  const listOptions = entry?.options ?? null;

  // Opportunistic seed: if this tab's own key already has data cached from
  // earlier this session, skip the loading flash and show it immediately
  // (the reactive read above already renders it) while still refetching
  // below to confirm it's current.
  const [loading, setLoading] = useState(
    () => !usePatientsStore.getState().lists[listKey],
  );
  const [refreshing, setRefreshing] = useState(false);

  // Bulk-resolved via ?include=active_visit (pkg/listquery's generic
  // include mechanism) — one query for the whole page, not one per row.
  // Page-scoped and independent of the isUnfiltered/store split above:
  // included data is inherently per-fetch, never written into the shared
  // patients store.
  const [activeVisits, setActiveVisits] = useState<Record<string, Visit>>({});

  // `showLoading` defaults on so every direct caller (mount, DataFooter's
  // onPageChange/onPerPageChange) gets skeleton-swap feedback — pull-to
  // refresh opts out since it already has its own `refreshing` spinner and
  // toggling `loading` too would flicker the list to skeleton rows
  // underneath it.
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
              | Record<string, Visit>
              | undefined) ?? {},
          );
        }
      })
      .finally(() => {
        if (showLoading) setLoading(false);
      });
  }

  // Fires on mount and whenever this tab's own applied filters actually
  // change (reference-stable otherwise — see tabElements' own comment in
  // PatientsScreen) — not on every render, and not just because some other
  // tab became active. Defaults to page 1, so a filter change also resets
  // pagination. Once loaded, switching away and back shows the same cached
  // data with no refetch; pull-to-refresh (below) is what deliberately
  // re-fetches without a filter change.
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchPatients, appliedFilters, onListOptions]);

  async function handleRefresh() {
    setRefreshing(true);
    return await load(1, listOptions?.meta.per_page ?? PER_PAGE, false).finally(
      () => setRefreshing(false),
    );
  }

  // Re-registers on every render so PatientsScreen always holds this tab's
  // latest closure (captures the current appliedFilters/listOptions) — a
  // ref assignment is cheap enough that there's no need to gate this behind
  // a dependency array.
  useEffect(() => {
    onRegisterRefresh?.(tabId, handleRefresh);
  });

  // While loading, a fixed-length array of `null`s drives the same
  // ScreenLayoutFlashList/renderItem — swapping in DataSkeletonRow for
  // DataRow per item — instead of swapping out the whole list region for a
  // differently-shaped tree, which would drop FlashList's own padding/
  // background chrome for that render.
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
      renderItem={({ item }) =>
        item ? (
          <DataRow<PatientRowData>
            key={item.id}
            id={item.id}
            data={toPatientRowData(item)}
            config={patientRowConfig}
            onPress={() =>
              router.push({
                pathname: "/patients/[id]",
                params: {
                  id: item.id,
                  name: `${item.person.given_name} ${item.person.family_name}`,
                },
              })
            }
            actions={Actions}
          />
        ) : (
          <DataSkeletonRow />
        )
      }
      ListEmptyComponent={
        loading ? null : (
          <View className="items-center py-10">
            <Text className="text-sm text-muted-foreground">
              No patients found.
            </Text>
          </View>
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
