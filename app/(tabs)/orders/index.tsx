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
import { Alert } from "@/components/ui/alert";
import { toast } from "@/components/ui/toast";
import { useOrdersStore } from "@/store/orders-store";
import { usePatientsStore } from "@/store/patients-store";
import { useReferenceStore } from "@/store/reference-store";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useTheme } from "@/hooks/use-theme";
import type { Order } from "@/types/orders";
import type { ListOptions } from "@/types/api";
import { coreParamsKey } from "@/lib/api/utils";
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

export default function OrdersScreen() {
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
    module: "orders",
    title: "Orders",
    subtitle: "All patient orders",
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
      presetParams: t.id === "all" ? undefined : { status: t.id },
    })),
    filters: filtersByTab,
  };

  return (
    <ScreenLayoutTabs config={config}>
      {ORDER_STATUS_TABS.map((t) => (
        <ScreenTabs.Tab key={t.id} name={t.id}>
          <OrdersQueue
            tabId={t.id}
            presetParams={t.id === "all" ? undefined : { status: t.id }}
            onListOptions={setListOptions}
            onRegisterRefresh={registerRefresh}
          />
        </ScreenTabs.Tab>
      ))}
    </ScreenLayoutTabs>
  );
}

/** Flat view-model DataRow renders from — patient name resolved via
 * patients-store's own cached registry (same client-side lookup the old
 * mock screens used); a real `?include=patient` on GET /orders would be a
 * cleaner fetch-time resolution but isn't built this phase. */
interface OrderQueueRowView {
  id: string;
  patient_name: string;
  description: string;
  status: string;
  priority: string;
  date_activated: string;
}

function toOrderQueueRowView(
  order: Order,
  patientNames: Record<string, string>,
): OrderQueueRowView {
  return {
    id: String(order.id),
    patient_name: patientNames[order.patient_id] ?? order.patient_id,
    description:
      order.instructions ?? order.order_number ?? `Order #${order.id}`,
    status: order.status,
    priority: order.priority,
    date_activated: order.date_activated,
  };
}

const orderQueueRowConfig: DataRowConfig<OrderQueueRowView> = {
  id: { hidden: true },
  patient_name: { pinned: true, bold: true },
  description: { pinned: true },
  status: { type: "status", order: 1 },
  priority: { type: "badge", order: 2 },
  date_activated: { type: "datetime", order: 3 },
};

interface OrdersQueueProps {
  tabId: string;
  presetParams?: Record<string, string>;
  onListOptions: (options: ListOptions) => void;
  onRegisterRefresh?: (tabId: string, refresh: () => Promise<void>) => void;
}

function OrdersQueue({
  tabId,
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
  const patients = usePatientsStore((s) => s.patients);
  const patientNames = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of patients) {
      map[p.id] = listName(p.person.given_name, p.person.family_name);
    }
    return map;
  }, [patients]);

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
    queueMicrotask(load);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedFilters]);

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
        const view = toOrderQueueRowView(item, patientNames);
        return (
          <DataRow<OrderQueueRowView>
            key={item.id}
            id={String(item.id)}
            data={view}
            config={orderQueueRowConfig}
            onPress={() =>
              router.push({
                pathname: "/orders/[id]",
                params: { id: String(item.id) },
              })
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
            title="No orders yet"
            description="Orders placed for patients will appear here."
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
