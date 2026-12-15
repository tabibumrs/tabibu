import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import {
  ScreenLayout,
  ScreenLayoutContent,
} from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { ProfileSwitcher } from "@/components/shared/profile-switcher";
import { TodayCard } from "@/components/dashboard/today-card";
import { WeekStrip } from "@/components/dashboard/week-strip";
import { DashboardCharts as Charts } from "@/components/dashboard/dashboard-charts";
import { AppointmentsCard } from "@/components/dashboard/appointments-card";
import { NotificationsCard } from "@/components/dashboard/notifications-card";
import { NextAppointmentCard } from "@/components/dashboard/next-appointment-card";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { dashboardCards } from "@/lib/dashboard/cards";
import { useDashboardStore } from "@/store/dashboard-store";
import { DashboardRangeSync, RANGE_FILTERS, rangeLabel } from "@/lib/dashboard/range-filter";
import { useNotificationsStore } from "@/store/notifications-store";
import { useReferenceStore } from "@/store/reference-store";
import { useShallow } from "zustand/react/shallow";
import { useSessionStore } from "@/store/session-store";

const NO_PRIVILEGES: readonly string[] = [];

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/**
 * Home dashboard (docs/data-rendering.md, Screens), backed by GET /dashboard.
 * The server returns only the sections the signed-in role may see, so the
 * summary cards, charts and side cards all follow from what came back — a
 * cashier sees money, a nurse the queue and visits, an administrator a bit
 * of everything. Headline numbers are SummaryCards (lib/dashboard/cards.ts)
 * in the header; charts are ChartCards over components/ui/charts.
 *
 * Wide, after docs/references/screens/dashboard-1.jpg: a main column of
 * charts and today's lists, and a side column with the date card, week
 * strip and the next appointment. Phone: one column, date first.
 */
export default function HomeScreen() {
  const { md, lg } = useBreakpoint();
  const givenName = useSessionStore((s) => {
    const profile = s.profiles.find((p) => p.id === s.activeProfileId);
    return profile?.person?.given_name ?? "User";
  });
  const range = useDashboardStore((s) => s.range);
  const data = useDashboardStore((s) => s.byRange[s.range]);
  const fetchDashboard = useDashboardStore((s) => s.fetchDashboard);
  const fetchInbox = useNotificationsStore((s) => s.fetchInbox);
  const currency = useReferenceStore((s) => s.installation?.currency_code);
  const access = useSessionStore(
    useShallow((s) => {
      const p = s.profiles.find((x) => x.id === s.activeProfileId);
      return { privileges: p?.privileges ?? NO_PRIVILEGES, isSuperAdmin: !!p?.isSuperAdmin };
    }),
  );
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    () => Promise.all([fetchDashboard(), fetchInbox()]),
    [fetchDashboard, fetchInbox],
  );
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const config: ScreenLayoutConfig = {
    module: "dashboard",
    title: `${greeting()}, ${givenName}`,
    subtitle: "Here's your day at a glance",
    headerAccessory: <ProfileSwitcher />,
    summaryCards: dashboardCards(data, currency, access.privileges, access.isSuperAdmin),
    filters: RANGE_FILTERS,
    actions: [
      {
        label: "Refresh",
        icon: refreshing ? "spin.arrow.clockwise" : "arrow.clockwise",
        onPress: () => {
          setRefreshing(true);
          void load().finally(() => setRefreshing(false));
        },
      },
    ],
  };

  const date = (
    <View className="gap-3">
      <TodayCard
        appointments={data?.appointments?.today.value ?? 0}
        inQueue={data?.queue?.waiting.value ?? 0}
      />
      <WeekStrip />
    </View>
  );

  const overview = (
    <Text className="text-lg font-semibold text-foreground">
      Overview · <Text className="font-normal text-muted-foreground">{rangeLabel(range)}</Text>
    </Text>
  );

  const appointments = data?.appointments;
  const lists = (
    <>
      {appointments ? (
        <AppointmentsCard appointments={appointments.list ?? []} />
      ) : null}
      <NotificationsCard />
    </>
  );

  return (
    <ScreenLayout config={config}>
      <DashboardRangeSync />
      <ScreenLayoutContent refreshing={refreshing}>
        <View className="gap-3 pb-8 pt-2">
          {md ? (
            <View className="flex-row items-start gap-3">
              <View className="gap-3" style={{ flex: lg ? 2.2 : 1.6 }}>
                {/*{overview}*/}
                {data ? <Charts data={data} wide={lg} /> : null}
                {lg && appointments ? (
                  <View className="flex-row items-start gap-3">
                    <View className="flex-1">
                      <AppointmentsCard
                        appointments={appointments.list ?? []}
                      />
                    </View>
                    <View className="flex-1">
                      <NotificationsCard />
                    </View>
                  </View>
                ) : (
                  lists
                )}
              </View>
              <View className="flex-1 gap-3">
                {date}
                {appointments ? (
                  <NextAppointmentCard
                    appointment={appointments.next}
                    onCheckedIn={() => void load()}
                  />
                ) : null}
              </View>
            </View>
          ) : (
            <>
              {date}
              {appointments ? (
                <NextAppointmentCard
                  appointment={appointments.next}
                  onCheckedIn={() => void load()}
                />
              ) : null}
              {overview}
              {data ? <Charts data={data} wide={false} /> : null}
              {lists}
            </>
          )}
        </View>
      </ScreenLayoutContent>
    </ScreenLayout>
  );
}
