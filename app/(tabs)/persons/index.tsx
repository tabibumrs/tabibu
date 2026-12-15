import { useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import { nav } from "@/lib/navigation";
import { ScreenLayoutFlashList } from "@/components/screens/screen-layout-tabs";
import {
  ScreenLayout,
  useScreenLayout,
  type ScreenLayoutConfig,
} from "@/components/screens/screen-layout";
import { ScreenLayoutSplitView } from "@/components/screens/screen-layout-split-view";
import {
  DataRow,
  DataFooter,
  DataSkeletonRow,
  DataEmptyState,
  type DataRowConfig,
} from "@/components/ui/data";
import { PersonDetailContent } from "@/components/persons/person-detail-content";
import { usePersonsStore, EMPTY_PERSONS } from "@/store/persons-store";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useTheme } from "@/hooks/use-theme";
import { coreParamsKey, paramsKey } from "@/lib/api/utils";
import { listName } from "@/lib/format";
import { formatLabel } from "@/lib/forms";
import { cn } from "@/lib/utils";
import type { Person } from "@/types/persons";
import type { ListOptions } from "@/types/api";

// "" is the established "no tabs" sentinel for ScreenLayoutConfig.filters —
// plain ScreenLayout always sets its own context's activeTab to "" (see
// screen-layout.tsx), so this is simply that same key, not something specific
// to tabs.
const NO_TABS_ID = "";
const PER_PAGE = 20;

export default function PersonsScreen() {
  const { md } = useBreakpoint();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (md) {
    return (
      <ScreenLayoutSplitView
        list={
          <PersonsListScreen
            splitView
            onSelect={setSelectedId}
            selectedId={selectedId}
          />
        }
        detail={
          selectedId ? (
            <PersonDetailContent
              key={selectedId}
              id={selectedId}
              ignoreSidebarInset
            />
          ) : null
        }
      />
    );
  }

  return (
    <PersonsListScreen
      onSelect={(id) =>
        nav.person(id)
      }
    />
  );
}

interface PersonsListScreenProps {
  onSelect: (id: string) => void;
  /** True when rendered as ScreenLayoutSplitView's list pane — the
   * split-view's own outer frame already reserves the sidebar gutter once. */
  splitView?: boolean;
  /** Only meaningful in split-view mode — highlights the selected row. */
  selectedId?: string | null;
}

function PersonsListScreen({
  onSelect,
  splitView,
  selectedId,
}: PersonsListScreenProps) {
  const [listOptions, setListOptions] = useState<ListOptions | null>(null);
  const { theme } = useTheme();

  const config: ScreenLayoutConfig = {
    module: "persons",
    title: "Persons",
    subtitle: "Manage person records",
    backgroundColor: theme === "dark" ? "#000000" : "#FFFFFF",
    ignoreSidebarInset: splitView,
    actions: [{ label: "Refresh", icon: "arrow.clockwise", onPress: () => {} }],
    filters: {
      [NO_TABS_ID]: {
        options: listOptions?.filters,
        sortFields: listOptions?.sort_fields,
        fieldOverrides: { query: { hidden: false } },
      },
    },
  };

  return (
    <ScreenLayout config={config} scrollable={false}>
      <Persons
        onListOptions={setListOptions}
        onSelect={onSelect}
        selectedId={selectedId}
      />
    </ScreenLayout>
  );
}

interface PersonRowView {
  id: string;
  avatar: { given?: string; family?: string; photoUrl?: string };
  name: string;
  subtitle: string;
}

function toPersonRowView(person: Person): PersonRowView {
  return {
    id: person.id,
    avatar: {
      given: person.given_name,
      family: person.family_name,
      photoUrl: person.photo_url,
    },
    name: listName(person.given_name, person.family_name),
    subtitle: [
      person.sex ? formatLabel(person.sex) : null,
      person.primary_phone,
    ]
      .filter(Boolean)
      .join(" · "),
  };
}

// Avatar, name and a muted sex · phone line — iOS Contacts plus just
// enough to tell two people with the same name apart.
const personRowConfig: DataRowConfig<PersonRowView> = {
  id: { hidden: true },
  avatar: { avatar: true },
  name: { pinned: true, bold: true },
  subtitle: { pinned: true },
};

interface PersonsProps {
  onListOptions: (options: ListOptions) => void;
  onSelect: (id: string) => void;
  selectedId?: string | null;
}

function Persons({ onListOptions, onSelect, selectedId }: PersonsProps) {
  const ctx = useScreenLayout();
  const { md } = useBreakpoint();
  const tabFilterValues = ctx.filterValues[NO_TABS_ID];
  const appliedFilters = useMemo(
    () => tabFilterValues ?? {},
    [tabFilterValues],
  );
  // Content, not identity: re-seeding the same filters (a tab switch
  // re-applying its preset) yields a new object with identical values,
  // which must not refetch and tear the list down to skeletons again.
  const filtersKey = paramsKey(appliedFilters);

  const fetchPersons = usePersonsStore((s) => s.fetchPersons);
  const listKey = coreParamsKey(appliedFilters);
  const entry = usePersonsStore((s) => s.lists[listKey]);
  const persons = entry?.data ?? EMPTY_PERSONS;
  const listOptions = entry?.options ?? null;

  const [loading, setLoading] = useState(() => !entry);
  const [refreshing, setRefreshing] = useState(false);

  async function load(page = 1, per_page = PER_PAGE, showLoading = true) {
    if (showLoading) setLoading(true);
    return await fetchPersons({ ...appliedFilters, page, per_page })
      .then((res) => {
        if (res.ok) onListOptions(res.data.options);
      })
      .finally(() => {
        if (showLoading) setLoading(false);
      });
  }

  useEffect(() => {
    queueMicrotask(() => load(1, PER_PAGE, !entry));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtersKey]);

  async function handleRefresh() {
    setRefreshing(true);
    return await load(1, listOptions?.meta.per_page ?? PER_PAGE, false).finally(
      () => setRefreshing(false),
    );
  }

  const filtersApplied = Object.keys(tabFilterValues ?? {}).length > 0;
  function clearFilters() {
    const keys = Object.keys(tabFilterValues ?? {});
    if (keys.length === 0) return;
    ctx.setFilterValues(NO_TABS_ID, {});
    const routerParams: Record<string, undefined> = {};
    for (const key of keys) routerParams[key] = undefined;
    router.setParams(routerParams);
  }

  const listData: (Person | null)[] = loading
    ? Array.from({ length: md ? 10 : 8 }, () => null)
    : persons;

  return (
    <ScreenLayoutFlashList<Person | null>
      data={listData}
      keyExtractor={(p, i) => p?.id ?? `skeleton-${i}`}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      renderItem={({ item }) =>
        item ? (
          <DataRow<PersonRowView>
            key={item.id}
            id={item.id}
            data={toPersonRowView(item)}
            config={personRowConfig}
            variant="sm"
            avatarVariant="people"
            onPress={() => onSelect(item.id)}
            className={cn(selectedId === item.id && "bg-primary/15")}
          />
        ) : (
          <DataSkeletonRow avatar fields={0} />
        )
      }
      ListEmptyComponent={
        loading ? null : (
          <DataEmptyState
            filtered={filtersApplied}
            onClearFilters={clearFilters}
            icon="person.crop.circle.fill"
            title="No persons yet"
            description="Persons appear here once registered."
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
