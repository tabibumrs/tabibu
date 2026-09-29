import { useEffect, useMemo, useState } from "react";
import { router } from "expo-router";
import { ScreenLayoutFlashList } from "@/components/screens/screen-layout-tabs";
import { useScreenLayout } from "@/components/screens/screen-layout";
import {
  DataRow,
  DataFooter,
  DataSkeletonRow,
  type DataRowConfig,
  DataAction,
} from "@/components/ui/data";
import { EmptyTab } from "@/components/shared/empty-tab";
import { Alert } from "@/components/ui/alert";
import { toast } from "@/components/ui/toast";
import { useOrdersStore } from "@/store/orders-store";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import type { Patient } from "@/types/patients";
import type { ListOptions } from "@/types/api";
import type { Order } from "@/types/orders";

const PER_PAGE = 20;

/** Flat view-model DataRow renders from — same "caller pre-flattens"
 * convention as visits-tab.tsx's own toVisitRowView. */
interface OrderRowView {
  id: string;
  description: string;
  status: string;
  payment_status: string;
  unit_price?: number;
  date_activated: string;
}

function toOrderRowView(order: Order): OrderRowView {
  return {
    id: String(order.id),
    description: order.instructions ?? order.order_number ?? `Order #${order.id}`,
    status: order.status,
    payment_status: order.payment_status,
    unit_price: order.unit_price,
    date_activated: order.date_activated,
  };
}

const orderRowConfig: DataRowConfig<OrderRowView> = {
  id: { hidden: true },
  description: { pinned: true, bold: true },
  status: { type: "status", order: 1 },
  payment_status: { type: "badge", order: 2 },
  unit_price: { type: "currency", order: 3 },
  date_activated: { type: "datetime", order: 4 },
};

interface OrdersTabProps {
  patient: Patient;
  onListOptions?: (options: ListOptions) => void;
  onRegisterRefresh?: (tabId: string, refresh: () => Promise<void>) => void;
}

export function OrdersTab({ patient, onListOptions, onRegisterRefresh }: OrdersTabProps) {
  const { md } = useBreakpoint();
  const ctx = useScreenLayout();
  const fetchOrders = useOrdersStore((s) => s.fetchOrders);
  const voidOrder = useOrdersStore((s) => s.voidOrder);

  // patient_id is a fixed baseline this tab always implies — hidden in
  // [id].tsx's fieldOverrides — unlike visits-tab.tsx's own suppression of
  // `query`, this tab keeps search enabled (does NOT hide `query`).
  const appliedFilters = useMemo(
    () => ({ patient_id: patient.id, ...ctx.filterValues["orders"] }),
    [patient.id, ctx.filterValues["orders"]],
  );

  const [orders, setOrders] = useState<Order[]>([]);
  const [listOptions, setListOptions] = useState<ListOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load(page = 1, per_page = PER_PAGE, showLoading = true) {
    if (showLoading) setLoading(true);
    return await fetchOrders({ ...appliedFilters, page, per_page })
      .then((res) => {
        if (res.ok) {
          setOrders(res.data.data);
          setListOptions(res.data.options);
          onListOptions?.(res.data.options);
        }
      })
      .finally(() => {
        if (showLoading) setLoading(false);
      });
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patient.id, appliedFilters]);

  function handleRefresh(): Promise<void> {
    setRefreshing(true);
    return load(1, listOptions?.meta.per_page ?? PER_PAGE, false).finally(() =>
      setRefreshing(false),
    );
  }

  useEffect(() => {
    onRegisterRefresh?.("orders", handleRefresh);
  });

  const listData: (Order | null)[] = loading
    ? Array.from({ length: md ? 6 : 4 }, () => null)
    : orders;

  // DataAction's `hidden`/`disabled` are plain booleans (unlike `label`/
  // `icon`/`variant`, which are per-row functions) — built per item inside
  // renderItem below so "Cancel order" can be left off a completed/
  // cancelled row's own list, rather than a single shared array.
  function buildActions(view: OrderRowView): DataAction<OrderRowView>[] {
    const actions: DataAction<OrderRowView>[] = [
      {
        label: "View details",
        icon: "info.circle",
        primary: true,
        onPress: (data) =>
          router.push({ pathname: "/orders/[id]", params: { id: data.id } }),
      },
    ];
    if (view.status !== "completed" && view.status !== "cancelled") {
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
                  toast.error("Couldn't cancel the order", { description: res.error, duration: 8000 });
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
      showBg={true}
      renderItem={({ item }) => {
        if (!item) return <DataSkeletonRow />;
        const view = toOrderRowView(item);
        return (
          <DataRow<OrderRowView>
            key={item.id}
            id={String(item.id)}
            data={view}
            config={orderRowConfig}
            actions={buildActions(view)}
          />
        );
      }}
      ListEmptyComponent={loading ? null : <EmptyTab label="Orders" />}
      ListFooterComponent={
        <DataFooter
          meta={listOptions?.meta}
          onPageChange={(page) => load(page, listOptions?.meta.per_page ?? PER_PAGE)}
          onPerPageChange={(perPage) => load(1, perPage)}
        />
      }
    />
  );
}
