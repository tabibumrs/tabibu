import { useCallback } from "react";
import { Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { ScreenLayout, ScreenLayoutContent } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import { ChartCard } from "@/components/dashboard/chart-card";
import { DataSkeletonRow } from "@/components/ui/data";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { dashboardCards, dayLabels } from "@/lib/dashboard/cards";
import { useDashboardStore } from "@/store/dashboard-store";
import { DashboardRangeSync, RANGE_FILTERS, rangeLabel } from "@/lib/dashboard/range-filter";
import { useReferenceStore } from "@/store/reference-store";
import { useShallow } from "zustand/react/shallow";
import { useSessionStore } from "@/store/session-store";

const NO_PRIVILEGES: readonly string[] = [];

/**
 * Reports — the facility's trends over a chosen window, from the same
 * role-gated GET /dashboard the home screen uses, laid out for reading
 * rather than glancing: every chart the role may see, plus the
 * period-on-period series behind each headline (after
 * docs/references/screens/financial-analytics-*.png).
 */
export default function ReportsScreen() {
  const { lg } = useBreakpoint();
  const range = useDashboardStore((s) => s.range);
  const data = useDashboardStore((s) => s.byRange[s.range]);
  const fetchDashboard = useDashboardStore((s) => s.fetchDashboard);
  const currency = useReferenceStore((s) => s.installation?.currency_code);
  const access = useSessionStore(
    useShallow((s) => {
      const p = s.profiles.find((x) => x.id === s.activeProfileId);
      return { privileges: p?.privileges ?? NO_PRIVILEGES, isSuperAdmin: !!p?.isSuperAdmin };
    }),
  );

  useFocusEffect(
    useCallback(() => {
      void fetchDashboard();
    }, [fetchDashboard]),
  );

  const config: ScreenLayoutConfig = {
    module: "reports",
    title: "Reports",
    subtitle: rangeLabel(range),
    summaryCards: dashboardCards(data, currency, access.privileges, access.isSuperAdmin),
    filters: RANGE_FILTERS,
  };

  const labels = data ? dayLabels(data) : [];
  const extra = data
    ? [
        data.appointments?.today.series && (
          <ChartCard
            key="appointments"
            title="Appointments booked"
            subtitle="Per day, cancellations excluded"
            chart={{ type: "bar", labels, series: [{ key: "booked", label: "Booked", values: data.appointments.today.series, colorIndex: 4 }] }}
          />
        ),
        data.patients?.new.series && (
          <ChartCard
            key="registrations"
            title="New registrations"
            subtitle="Patients registered per day"
            chart={{ type: "area", labels, series: [{ key: "new", label: "Registered", values: data.patients.new.series, colorIndex: 2 }] }}
          />
        ),
        data.queue?.waiting.series && (
          <ChartCard
            key="arrivals"
            title="Queue arrivals"
            subtitle="Patients joining the triage queue per day"
            chart={{ type: "bar", labels, series: [{ key: "arrivals", label: "Arrivals", values: data.queue.waiting.series, colorIndex: 3 }] }}
          />
        ),
        data.orders?.pending.series && (
          <ChartCard
            key="orders-placed"
            title="Orders placed"
            subtitle="Lab, imaging, drug and procedure orders per day"
            chart={{ type: "line", labels, series: [{ key: "orders", label: "Orders", values: data.orders.pending.series, colorIndex: 5 }] }}
          />
        ),
      ].filter(Boolean)
    : [];

  return (
    <ScreenLayout config={config}>
      <DashboardRangeSync />
      <ScreenLayoutContent>
        <View className="gap-3 pb-8 pt-2">
          <Text className="text-lg font-semibold text-foreground">Trends</Text>
          {!data ? (
            <>
              <DataSkeletonRow />
              <DataSkeletonRow />
            </>
          ) : (
            <>
              <DashboardCharts data={data} wide={lg} />
              {lg ? (
                <View className="flex-row flex-wrap gap-3">
                  {extra.map((c, i) => (
                    <View key={i} style={{ width: "48.5%" }}>
                      {c}
                    </View>
                  ))}
                </View>
              ) : (
                extra
              )}
            </>
          )}
        </View>
      </ScreenLayoutContent>
    </ScreenLayout>
  );
}
