import { useEffect } from "react";
import { useScreenLayout } from "@/components/screens/screen-layout";
import { useDashboardStore, type DashboardRange } from "@/store/dashboard-store";
import type { ScreenFilterConfig } from "@/types/screen-layout";

/** The dashboard's time window, declared as a screen filter — it lives in
 * the screen's own filter sheet (filter button in the header) like every
 * other screen's filters, rather than a bespoke control in the body. */
export const RANGE_FILTERS: Record<string, ScreenFilterConfig> = {
  "": {
    fields: [
      {
        key: "range",
        label: "Period",
        type: "radio-group",
        options: [
          { value: "week", label: "Last 7 days" },
          { value: "month", label: "Last 30 days" },
        ],
      },
    ],
  },
};

/** Applies the filter sheet's `range` to the dashboard store. Rendered
 * inside the ScreenLayout, since the applied values live in its context. */
export function DashboardRangeSync() {
  const { filterValues } = useScreenLayout();
  const range = filterValues[""]?.range as DashboardRange | undefined;
  const setRange = useDashboardStore((s) => s.setRange);
  useEffect(() => {
    if (range === "week" || range === "month") setRange(range);
  }, [range, setRange]);
  return null;
}

export function rangeLabel(range: DashboardRange): string {
  return range === "month" ? "Last 30 days" : "Last 7 days";
}
