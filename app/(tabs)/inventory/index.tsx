import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { router } from "expo-router";
import { nav } from "@/lib/navigation";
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
import { useInventoryStore } from "@/store/inventory-store";
import { useReferenceStore } from "@/store/reference-store";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useTheme } from "@/hooks/use-theme";
import { coreParamsKey, paramsKey } from "@/lib/api/utils";
import type { InventoryItem } from "@/types/inventory";
import type { ListOptions } from "@/types/api";

const CATEGORY_TABS = [
  { id: "drugs", label: "Drugs", category: "drug" },
  { id: "supplies", label: "Supplies", category: "supply" },
  { id: "equipment", label: "Equipment", category: "equipment" },
] as const;

const PER_PAGE = 20;

export default function InventoryScreen() {
  const departments = useReferenceStore((s) => s.departments);
  const [listOptions, setListOptions] = useState<ListOptions | null>(null);
  const { theme } = useTheme();
  const filterOverrides = useMemo(
    () => ({
      query: { hidden: false },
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

  const sharedFilters: ScreenFilterConfig = useMemo(
    () => ({
      options: listOptions?.filters,
      sortFields: listOptions?.sort_fields,
      fieldOverrides: filterOverrides,
    }),
    [listOptions, filterOverrides],
  );

  const filtersByTab = useMemo(() => {
    const map: Record<string, ScreenFilterConfig> = {};
    for (const t of CATEGORY_TABS) map[t.id] = sharedFilters;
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

  const config: ScreenLayoutConfig = {
    module: "inventory",
    title: "Inventory",
    subtitle: "Stock levels and supplies",
    backgroundColor: theme === "dark" ? "#000000" : "#FFFFFF",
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
        label: "New item",
        icon: "shippingbox.fill",
        onPress: () => forms.open("inventory.create-item"),
      },
      {
        label: "New drug",
        icon: "pills.fill",
        onPress: () => forms.open("inventory.create-drug"),
      },
      {
        label: "New orderable",
        icon: "list.clipboard",
        onPress: () => forms.open("inventory.create-orderable"),
      },
    ],
    tabs: CATEGORY_TABS.map((t) => ({
      id: t.id,
      label: t.label,
      presetParams: { category: t.category },
    })),
    filters: filtersByTab,
  };

  return (
    <ScreenLayoutTabs config={config}>
      {CATEGORY_TABS.map((t) => (
        <ScreenTabs.Tab key={t.id} name={t.id}>
          <InventoryItems
            tabId={t.id}
            presetParams={{ category: t.category }}
            onListOptions={setListOptions}
            onRegisterRefresh={registerRefresh}
          />
        </ScreenTabs.Tab>
      ))}
    </ScreenLayoutTabs>
  );
}

interface InventoryItemRowView {
  id: string;
  photo: { given?: string; photoUrl?: string };
  item_name: string;
  item_code: string;
  current_quantity: number;
  department_id: number;
  is_active: string;
}

/** Whether an item's stock has fallen to or below its reorder threshold —
 * used to prefix a warning glyph onto the row's own name field, since
 * DataRowConfig's `hidden`/badge fields are static per column, not
 * evaluable per row (the low-stock *badge* proper lives on the detail
 * screen instead, where plain JSX can render it conditionally). */
function isLowStock(item: InventoryItem): boolean {
  return (
    item.reorder_level != null && item.current_quantity <= item.reorder_level
  );
}

function toInventoryItemRowView(
  item: InventoryItem,
  photoUrl: string | undefined,
): InventoryItemRowView {
  return {
    id: item.id,
    photo: { given: item.item_name, photoUrl },
    item_name: isLowStock(item) ? `⚠ ${item.item_name}` : item.item_name,
    item_code: item.item_code,
    current_quantity: item.current_quantity,
    department_id: item.department_id,
    is_active: item.is_active ? "Active" : "Inactive",
  };
}

const inventoryItemRowConfig: DataRowConfig<InventoryItemRowView> = {
  id: { hidden: true },
  photo: { avatar: true },
  item_name: { pinned: true, bold: true },
  item_code: { pinned: true },
  current_quantity: { type: "number", label: "Quantity", order: 1 },
  department_id: { hidden: true },
  is_active: { type: "status", order: 2 },
};

interface InventoryItemsProps {
  tabId: string;
  presetParams: { category: string };
  onListOptions: (options: ListOptions) => void;
  onRegisterRefresh?: (tabId: string, refresh: () => Promise<void>) => void;
}

function InventoryItems({
  tabId,
  presetParams,
  onListOptions,
  onRegisterRefresh,
}: InventoryItemsProps) {
  const ctx = useScreenLayout();
  const { md } = useBreakpoint();
  const tabFilterValues = ctx.filterValues[tabId];
  const appliedFilters = useMemo(
    () => ({ ...presetParams, ...tabFilterValues }),
    [presetParams, tabFilterValues],
  );
  // Content, not identity: re-seeding the same filters (a tab switch
  // re-applying its preset) yields a new object with identical values,
  // which must not refetch and tear the list down to skeletons again.
  const filtersKey = paramsKey(appliedFilters);
  const fetchInventoryItems = useInventoryStore((s) => s.fetchInventoryItems);
  const coverPhotos = useInventoryStore((s) => s.coverPhotos);

  const filtersApplied = Object.keys(tabFilterValues ?? {}).length > 0;
  function clearFilters() {
    const keys = Object.keys(tabFilterValues ?? {});
    if (keys.length === 0) return;
    ctx.setFilterValues(tabId, {});
    const routerParams: Record<string, undefined> = {};
    for (const key of keys) routerParams[key] = undefined;
    router.setParams(routerParams);
  }

  const listKey = coreParamsKey(appliedFilters);
  const entry = useInventoryStore((s) => s.lists[listKey]);
  const items = entry?.data ?? [];
  const listOptions = entry?.options ?? null;

  const [loading, setLoading] = useState(() => !entry);
  const [refreshing, setRefreshing] = useState(false);

  async function load(page = 1, per_page = PER_PAGE, showLoading = true) {
    if (showLoading) setLoading(true);
    return await fetchInventoryItems({ ...appliedFilters, page, per_page })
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

  useEffect(() => {
    onRegisterRefresh?.(tabId, handleRefresh);
  });

  const listData: (InventoryItem | null)[] = loading
    ? Array.from({ length: md ? 10 : 8 }, () => null)
    : items;

  const Actions: DataAction<InventoryItemRowView>[] = [
    {
      label: "Receive stock",
      icon: "tray.and.arrow.down",
      onPress: (data) =>
        forms.open("inventory.create-batch", { inventoryItemId: data.id }),
    },
    {
      label: "Adjust stock",
      icon: "slider.horizontal.3",
      onPress: (data) =>
        forms.open("inventory.adjust-stock", { inventoryItemId: data.id }),
    },
    {
      label: "View details",
      icon: "info.circle",
      primary: true,
      onPress: (data) =>
        nav.inventoryItem(data.id),
    },
  ];

  return (
    <ScreenLayoutFlashList<InventoryItem | null>
      data={listData}
      keyExtractor={(item, i) => (item ? item.id : `skeleton-${i}`)}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      renderItem={({ item }) =>
        item ? (
          <DataRow<InventoryItemRowView>
            key={item.id}
            id={item.id}
            data={toInventoryItemRowView(item, coverPhotos[item.id])}
            config={inventoryItemRowConfig}
            onPress={() =>
              nav.inventoryItem(item.id)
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
            icon="shippingbox.fill"
            title="No items yet"
            description="Add stock items to start tracking inventory."
            action={{
              label: "New item",
              icon: "shippingbox.fill",
              onPress: () => forms.open("inventory.create-item"),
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
