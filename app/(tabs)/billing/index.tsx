import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { forms } from "@/lib/forms/runtime";
import { billSheet } from "@/components/billing/bill-sheet";
import { useBillingStore } from "@/store/billing-store";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useTheme } from "@/hooks/use-theme";
import { formatLabel } from "@/lib/forms";
import type { Bill, BillingSummary } from "@/types/billing";
import type { ListOptions } from "@/types/api";

// Tabs driven directly off bill_status_enum, per explicit correction — not
// the earlier "Invoices/Payments/Waivers" grouping. Each tab is its own
// independently-fetching component, exactly mirroring
// app/(tabs)/patients/index.tsx's per-tab Patients() pattern.
const BILL_STATUSES = [
  "open",
  "partial",
  "paid",
  "waived",
  "cancelled",
] as const;
type BillStatus = (typeof BILL_STATUSES)[number];

const PER_PAGE = 20;

export default function BillingScreen() {
  const [listOptions, setListOptions] = useState<ListOptions | null>(null);
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const fetchBillingSummary = useBillingStore((s) => s.fetchBillingSummary);
  const { theme } = useTheme();

  useEffect(() => {
    fetchBillingSummary().then((res) => {
      if (res.ok) setSummary(res.data);
    });
  }, [fetchBillingSummary]);

  const sharedFilters: ScreenFilterConfig = useMemo(
    () => ({
      options: listOptions?.filters,
      sortFields: listOptions?.sort_fields,
      fieldOverrides: { query: { hidden: false } },
    }),
    [listOptions],
  );

  const filtersByTab = useMemo(() => {
    const map: Record<string, ScreenFilterConfig> = {};
    for (const s of BILL_STATUSES) map[s] = sharedFilters;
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
    module: "billing",
    title: "Billing",
    subtitle: "Invoices and payments",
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
      {
        label: "New bill",
        icon: "doc.badge.plus",
        onPress: () => forms.open("billing.generate-bill"),
      },
    ],
    tabs: BILL_STATUSES.map((s) => ({
      id: s,
      label: formatLabel(s),
      presetParams: { status: s },
    })),
    filters: filtersByTab,
  };

  return (
    <ScreenLayoutTabs config={config}>
      {BILL_STATUSES.map((s) => (
        <ScreenTabs.Tab key={s} name={s}>
          <Bills
            tabId={s}
            presetParams={{ status: s }}
            onListOptions={setListOptions}
            onRegisterRefresh={registerRefresh}
          />
        </ScreenTabs.Tab>
      ))}
    </ScreenLayoutTabs>
  );
}

interface BillRowView {
  id: string;
  bill_number: string;
  status: string;
  total_amount: number;
  paid_amount: number;
  created_at: string;
}

function toBillRowView(bill: Bill): BillRowView {
  return {
    id: String(bill.id),
    bill_number: bill.bill_number,
    status: bill.status,
    total_amount: bill.total_amount,
    paid_amount: bill.paid_amount,
    created_at: bill.created_at,
  };
}

const billRowConfig: DataRowConfig<BillRowView> = {
  id: { hidden: true },
  bill_number: { pinned: true, bold: true },
  status: { type: "status", order: 1 },
  total_amount: { type: "currency", label: "Total", order: 2 },
  paid_amount: { type: "currency", label: "Paid", order: 3 },
  created_at: { type: "datetime", order: 4 },
};

interface BillsProps {
  tabId: string;
  presetParams: { status: BillStatus };
  onListOptions: (options: ListOptions) => void;
  onRegisterRefresh?: (tabId: string, refresh: () => Promise<void>) => void;
}

/** Mirrors app/(tabs)/patients/index.tsx's own Patients() component — one
 * instance per tab, its own cache slot via coreParamsKey, its own
 * fetch/loading/refresh state. */
function Bills({
  tabId,
  presetParams,
  onListOptions,
  onRegisterRefresh,
}: BillsProps) {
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
  const fetchBills = useBillingStore((s) => s.fetchBills);

  const filtersApplied = Object.keys(tabFilterValues ?? {}).length > 0;
  function clearFilters() {
    const keys = Object.keys(tabFilterValues ?? {});
    if (keys.length === 0) return;
    ctx.setFilterValues(tabId, {});
    const routerParams: Record<string, undefined> = {};
    for (const key of keys) routerParams[key] = undefined;
    router.setParams(routerParams);
  }

  const [bills, setBills] = useState<Bill[]>([]);
  const [listOptions, setListOptionsLocal] = useState<ListOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load(page = 1, per_page = PER_PAGE, showLoading = true) {
    if (showLoading) setLoading(true);
    return await fetchBills({ ...appliedFilters, page, per_page })
      .then((res) => {
        if (res.ok) {
          setBills(res.data.data);
          setListOptionsLocal(res.data.options);
          onListOptions(res.data.options);
        }
      })
      .finally(() => {
        if (showLoading) setLoading(false);
      });
  }

  useEffect(() => {
    queueMicrotask(load);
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

  const listData: (Bill | null)[] = loading
    ? Array.from({ length: md ? 10 : 8 }, () => null)
    : bills;

  const buildActions = (view: BillRowView): DataAction<BillRowView>[] => {
    const settled = view.status === "paid" || view.status === "waived";
    return [
      {
        label: settled ? "View receipt" : "Record payment",
        icon: settled ? "doc.text" : "creditcard",
        primary: true,
        variant: view.status === "cancelled" ? "destructive" : "default",
        onPress: (data) =>
          settled
            ? billSheet.open(data.id)
            : forms.open("billing.record-payment", {
                billId: data.id,
                amountDue: String(data.total_amount - data.paid_amount),
              }),
      },
      {
        label: "View details",
        icon: "info.circle",
        onPress: (data) => billSheet.open(data.id),
      },
    ];
  };

  return (
    <ScreenLayoutFlashList<Bill | null>
      data={listData}
      keyExtractor={(b, i) => (b ? String(b.id) : `skeleton-${i}`)}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      renderItem={({ item }) => {
        if (!item) return <DataSkeletonRow />;
        const view = toBillRowView(item);
        return (
          <DataRow<BillRowView>
            key={item.id}
            id={String(item.id)}
            data={view}
            config={billRowConfig}
            actions={buildActions(view)}
            onPress={() => billSheet.open(view.id)}
          />
        );
      }}
      ListEmptyComponent={
        loading ? null : (
          <DataEmptyState
            filtered={filtersApplied}
            onClearFilters={clearFilters}
            icon="creditcard.fill"
            title="No bills yet"
            description="Generate a bill from a patient's visit to see it here."
            action={{
              label: "New bill",
              icon: "plus",
              onPress: () => forms.open("billing.generate-bill"),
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
