import { useEffect } from "react";
import { coreParamsKey } from "@/lib/api/utils";
import { useOrdersStore } from "@/store/orders-store";
import type { SummaryCardConfig } from "@/types/screen-layout";

/** Live totals for a worklist's status tabs, read from what each tab
 * already fetched (every tab mounts eagerly) — no extra requests. */
export function worklistCards(base: Record<string, string> | undefined): SummaryCardConfig[] {
  const total = (status?: string) => () => {
    const key = coreParamsKey(countParams(base, status));
    const n = useOrdersStore((s) => s.lists[key]?.options?.meta.total);
    return { value: n ?? "—" };
  };
  return [
    { id: "pending", title: "Pending", value: "—", subtitle: "Waiting to start", icon: "clock.fill", iconColor: "warning", useLive: total("ordered") },
    { id: "progress", title: "In progress", value: "—", subtitle: "Being worked on", icon: "hourglass", iconColor: "info", useLive: total("in_progress") },
    { id: "completed", title: "Completed", value: "—", subtitle: "Done", icon: "checkmark.circle", iconColor: "success", useLive: total("completed") },
    { id: "all", title: "All orders", value: "—", subtitle: "Every status", icon: "list.clipboard", iconColor: "primary", useLive: total() },
  ];
}

const STATUSES = ["ordered", "in_progress", "completed"];

/** A totals-only fetch keyed apart (`count`) from the tabs' cached pages. */
function countParams(base: Record<string, string> | undefined, status?: string) {
  return { ...base, ...(status ? { status } : {}), count: "1", per_page: 1 };
}

/** Loads the totals worklistCards reads — tabs only fetch once shown. */
export function useWorklistCounts(base: Record<string, string> | undefined) {
  const fetchOrders = useOrdersStore((s) => s.fetchOrders);
  const key = JSON.stringify(base ?? {});
  useEffect(() => {
    void fetchOrders(countParams(base));
    for (const s of STATUSES) void fetchOrders(countParams(base, s));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchOrders, key]);
}
