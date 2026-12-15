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
import { Alert } from "@/components/ui/alert";
import { toast } from "@/components/ui/toast";
import { useOrdersStore } from "@/store/orders-store";
import { useReferenceStore } from "@/store/reference-store";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useTheme } from "@/hooks/use-theme";
import type { Order } from "@/types/orders";
import type { Patient } from "@/types/patients";
import type { ScreenModule } from "@/lib/modules";
import type { SummaryCardConfig } from "@/types/screen-layout";
import type { ListOptions } from "@/types/api";
import { coreParamsKey, paramsKey } from "@/lib/api/utils";
import { listName } from "@/lib/format";

// order-status tabs, backed by the real order_status_enum — deliberately
// not "kind" (Drug/Lab/Imaging) tabs: concept-class naming varies per
// hospital install and can't be relied on. department_id stays an
// available filter-sheet field, not a tab — department-specific screens
// (laboratory/pharmacy) fetch independently later, on their own build pass.
const ORDER_STATUS_TABS = [
  { id: "all", label: "All" },
  { id: "ordered", label: "Pending" },
  { id: "in_progress", label: "In Progress" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
] as const;

const PER_PAGE = 20;

export interface OrdersWorklistProps {
  module: ScreenModule;
  title: string;
  subtitle: string;
  /** Fixed params every tab adds — a department's worklist
   * (`department_id`), pharmacy's `has_drug_order`. */
  basePreset?: Record<string, string>;
  summaryCards?: SummaryCardConfig[];
  emptyTitle?: string;
  emptyDescription?: string;
}

/**
 * OrdersWorklist — orders by status tab (Pending / In progress / Completed
 * / Cancelled), Start/Complete/Cancel row actions, patient names from the
 * list's own `include=patient`. The Orders screen is the unscoped one;
 * Laboratory and Pharmacy are the same worklist narrowed by `basePreset`.
 */
export function OrdersWorklist({
  module,
  title,
  subtitle,
  basePreset,
  summaryCards,
  emptyTitle,
  emptyDescription,
}: OrdersWorklistProps) {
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
    for (const tab of ORDER_STATUS_TABS) map[tab.id] = sharedFilters;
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
    module,
    title,
    subtitle,
    summaryCards,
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
    tabs: ORDER_STATUS_TABS.map((t) => ({
      id: t.id,
      label: t.label,
      presetParams: t.id === "all" ? basePreset : { ...basePreset, status: t.id },
    })),
    filters: filtersByTab,
  };

  return (
    <ScreenLayoutTabs config={config}>
      {ORDER_STATUS_TABS.map((t) => (
        <ScreenTabs.Tab key={t.id} name={t.id}>
          <OrdersQueue
            tabId={t.id}
            presetParams={t.id === "all" ? basePreset : { ...basePreset, status: t.id }}
            emptyTitle={emptyTitle}
            emptyDescription={emptyDescription}
            onListOptions={setListOptions}
            onRegisterRefresh={registerRefresh}
          />
        </ScreenTabs.Tab>
      ))}
    </ScreenLayoutTabs>
  );
}

/** Flat view-model DataRow renders from — the patient comes from the
 * order list's own `include=patient` (orders-store's `orderPatients`). */
interface OrderQueueRowView {
  id: string;
  avatar: { given?: string; family?: string; photoUrl?: string };
  patient_name: string;
  description: string;
  status: string;
  priority: string;
  date_activated: string;
}

function toOrderQueueRowView(
  order: Order,
  patient: Patient | undefined,
): OrderQueueRowView {
  const person = patient?.person;
  return {
    id: String(order.id),
    avatar: { given: person?.given_name, family: person?.family_name, photoUrl: person?.photo_url },
    patient_name: person ? listName(person.given_name, person.family_name) : "Patient",
    description:
      order.instructions ?? order.order_number ?? `Order #${order.id}`,
    status: order.status,
    priority: order.priority,
    date_activated: order.date_activated,
  };
}

const orderQueueRowConfig: DataRowConfig<OrderQueueRowView> = {
  id: { hidden: true },
  avatar: { avatar: true },
  patient_name: { pinned: true, bold: true },
  description: { pinned: true },
  status: { type: "status", order: 1 },
  priority: { type: "badge", order: 2 },
  date_activated: { type: "datetime", order: 3 },
};

interface OrdersQueueProps {
  tabId: string;
  emptyTitle?: string;
  emptyDescription?: string;
  presetParams?: Record<string, string>;
  onListOptions: (options: ListOptions) => void;
  onRegisterRefresh?: (tabId: string, refresh: () => Promise<void>) => void;
}

function OrdersQueue({
  tabId,
  emptyTitle = "No orders yet",
  emptyDescription = "Orders placed for patients will appear here.",
  presetParams,
  onListOptions,
  onRegisterRefresh,
}: OrdersQueueProps) {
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
  const fetchOrders = useOrdersStore((s) => s.fetchOrders);
  const updateOrder = useOrdersStore((s) => s.updateOrder);
  const voidOrder = useOrdersStore((s) => s.voidOrder);

  const filtersApplied = Object.keys(tabFilterValues ?? {}).length > 0;
  function clearFilters() {
    const keys = Object.keys(tabFilterValues ?? {});
    if (keys.length === 0) return;
    ctx.setFilterValues(tabId, {});
    const routerParams: Record<string, undefined> = {};
    for (const key of keys) routerParams[key] = undefined;
    router.setParams(routerParams);
  }
  const orderPatients = useOrdersStore((s) => s.orderPatients);

  const listKey = coreParamsKey(appliedFilters);
  const entry = useOrdersStore((s) => s.lists[listKey]);
  const orders = entry?.data ?? [];
  const listOptions = entry?.options ?? null;

  const [loading, setLoading] = useState(() => !entry);
  const [refreshing, setRefreshing] = useState(false);

  async function load(page = 1, per_page = PER_PAGE, showLoading = true) {
    if (showLoading) setLoading(true);
    return await fetchOrders({ ...appliedFilters, page, per_page })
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

  const listData: (Order | null)[] = loading
    ? Array.from({ length: md ? 10 : 8 }, () => null)
    : orders;

  // DataAction's `disabled`/`hidden` are plain booleans (unlike `label`/
  // `icon`/`variant`, which are per-row functions) — built per item inside
  // renderItem below so a completed/cancelled row's own actions differ from
  // an in-progress one, rather than a single shared array.
  function buildActions(
    view: OrderQueueRowView,
  ): DataAction<OrderQueueRowView>[] {
    const actions: DataAction<OrderQueueRowView>[] = [];
    if (view.status !== "completed" && view.status !== "cancelled") {
      actions.push({
        label: view.status === "ordered" ? "Start" : "Complete",
        icon: view.status === "ordered" ? "play.circle" : "checkmark.circle",
        primary: true,
        onPress: async (data) => {
          const nextStatus =
            data.status === "ordered" ? "in_progress" : "completed";
          const res = await updateOrder(Number(data.id), {
            status: nextStatus,
          });
          if (!res.ok) {
            toast.error("Couldn't update the order", {
              description: res.error,
              duration: 8000,
            });
            return;
          }
          handleRefresh();
        },
      });
      actions.push({
        label: "Cancel order",
        icon: "xmark.circle",
        variant: "destructive",
        onPress: (data) => {
          Alert.alert("Cancel this order?", "This cannot be undone.", [
            { text: "Keep order", style: "cancel" },
            {
              text: "Cancel order",
              style: "destructive",
              onPress: async () => {
                const res = await voidOrder(Number(data.id));
                if (!res.ok) {
                  toast.error("Couldn't cancel the order", {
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
      });
    }
    return actions;
  }

  return (
    <ScreenLayoutFlashList<Order | null>
      data={listData}
      keyExtractor={(o, i) => (o ? String(o.id) : `skeleton-${i}`)}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      renderItem={({ item }) => {
        if (!item) return <DataSkeletonRow />;
        const view = toOrderQueueRowView(item, orderPatients[item.patient_id]);
        return (
          <DataRow<OrderQueueRowView>
            key={item.id}
            id={String(item.id)}
            data={view}
            config={orderQueueRowConfig}
            onPress={() =>
              nav.order(item.id)
            }
            actions={buildActions(view)}
          />
        );
      }}
      ListEmptyComponent={
        loading ? null : (
          <DataEmptyState
            filtered={filtersApplied}
            onClearFilters={clearFilters}
            icon="list.clipboard"
            title={emptyTitle}
            description={emptyDescription}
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
