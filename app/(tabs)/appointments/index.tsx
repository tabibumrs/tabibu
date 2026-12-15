import { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { ScreenLayout, ScreenLayoutContent } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { AgendaItem } from "@/components/appointments/agenda-item";
import { MonthGrid } from "@/components/appointments/month-grid";
import { WeekGrid, weekDays } from "@/components/appointments/week-grid";
import {
  addDays,
  rangeFor,
  rangeLabel,
  sameDay,
  startOfDay,
  startOfMonth,
  startOfWeek,
  stepAnchor,
  type CalendarView,
} from "@/components/appointments/range";
import { FilterStrip } from "@/components/ui/filter-strip";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { usePrivilege } from "@/hooks/use-privilege";
import { useThemeColor } from "@/hooks/use-theme-color";
import { coreParamsKey } from "@/lib/api/utils";
import { forms } from "@/lib/forms/runtime";
import { sheets } from "@/lib/sheets/runtime";
import { cn } from "@/lib/utils";
import { useReferenceStore } from "@/store/reference-store";
import { useVisitsStore } from "@/store/visits-store";
import type { SummaryCardConfig } from "@/types/screen-layout";
import type { Appointment } from "@/types/visits";

const VIEWS = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
];

const EMPTY: Appointment[] = [];

function rangeParams(view: CalendarView, anchor: Date) {
  const { from, to } = rangeFor(view, anchor);
  return { from: from.toISOString(), to: to.toISOString(), per_page: 200 };
}

/** Totals for the summary cards — each its own `per_page=1` count. */
function useCounts() {
  const fetchAppointments = useVisitsStore((s) => s.fetchAppointments);
  const [counts, setCounts] = useState<Record<string, number | undefined>>({});
  const load = useCallback(async () => {
    const today = startOfDay(new Date());
    const monthStart = startOfMonth(today);
    const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const queries: Record<string, Record<string, string | number>> = {
      today: { from: today.toISOString(), to: addDays(today, 1).toISOString() },
      upcoming: { from: addDays(today, 1).toISOString(), to: addDays(today, 8).toISOString() },
      completed: { from: monthStart.toISOString(), to: nextMonth.toISOString(), status: "completed" },
      cancelled: { from: monthStart.toISOString(), to: nextMonth.toISOString(), status: "cancelled" },
    };
    const entries = await Promise.all(
      Object.entries(queries).map(async ([k, q]) => {
        const res = await fetchAppointments({ ...q, per_page: 1 });
        return [k, res.ok ? res.data.options.meta.total : undefined] as const;
      }),
    );
    setCounts(Object.fromEntries(entries));
  }, [fetchAppointments]);
  return { counts, load };
}

/**
 * Appointments — derived from the visits module (backend
 * `/appointments`), its own screen because a diary reads differently from
 * the visits list. After docs/references/screens/appointments-*: a
 * Day/Week/Month switch and period navigator; wide screens get a time grid
 * (day/week) or month grid with the selected day's agenda beside it;
 * phones get a week strip / compact month and the agenda below. Tapping a
 * booking opens its sheet (check in, reschedule, cancel); tapping an empty
 * slot books there.
 */
export default function AppointmentsScreen() {
  const { md, lg } = useBreakpoint();
  const [view, setView] = useState<CalendarView>("week");
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [selected, setSelected] = useState(() => startOfDay(new Date()));
  const [refreshing, setRefreshing] = useState(false);
  const canBook = usePrivilege("visits:write");
  const departments = useReferenceStore((s) => s.departments);
  const fetchAppointments = useVisitsStore((s) => s.fetchAppointments);
  const patients = useVisitsStore((s) => s.appointmentPatients);
  const muted = useThemeColor("muted-foreground");

  const params = useMemo(() => rangeParams(view, anchor), [view, anchor]);
  const key = coreParamsKey(params);
  const appointments = useVisitsStore((s) => s.appointmentLists[key]?.data ?? EMPTY);
  const { counts, load: loadCounts } = useCounts();

  const load = useCallback(async () => {
    await Promise.all([fetchAppointments(params), loadCounts()]);
  }, [fetchAppointments, params, loadCounts]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  useEffect(() => {
    void fetchAppointments(params);
  }, [fetchAppointments, params]);

  const deptName = useCallback(
    (id: number) => departments.find((d) => d.id === id)?.name,
    [departments],
  );

  const book = useCallback(
    (day?: Date, hour?: number) =>
      forms.open("visits.book-appointment", {
        date: (day ?? selected).toISOString(),
        time: hour != null ? `${String(hour).padStart(2, "0")}:00` : undefined,
      }),
    [selected],
  );

  const openAppointment = useCallback(
    (a: Appointment) => sheets.open("visits.appointment", { appointmentId: String(a.id) }),
    [],
  );

  const summaryCards: SummaryCardConfig[] = [
    { id: "today", title: "Today", value: counts.today ?? "—", icon: "calendar", iconColor: "primary", subtitle: "Booked for today" },
    { id: "upcoming", title: "Next 7 days", value: counts.upcoming ?? "—", icon: "calendar.badge.plus", iconColor: "info", subtitle: "Upcoming" },
    { id: "completed", title: "Completed", value: counts.completed ?? "—", icon: "checkmark.circle", iconColor: "success", subtitle: "This month" },
    { id: "cancelled", title: "Cancelled", value: counts.cancelled ?? "—", icon: "xmark.circle", iconColor: "neutral", subtitle: "This month" },
  ];

  const config: ScreenLayoutConfig = {
    module: "appointments",
    title: "Appointments",
    subtitle: rangeLabel(view, anchor),
    summaryCards,
    actions: [
      ...(canBook ? [{ label: "Book appointment", icon: "calendar.badge.plus", primary: true, onPress: () => book() }] : []),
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

  const go = (dir: 1 | -1) => {
    const next = stepAnchor(view, anchor, dir);
    setAnchor(next);
    setSelected(view === "month" ? next : startOfDay(next));
  };
  const goToday = () => {
    const today = startOfDay(new Date());
    setAnchor(today);
    setSelected(today);
  };

  const dayAgenda = appointments
    .filter((a) => sameDay(new Date(a.scheduled_at), view === "day" ? anchor : selected))
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));

  const agenda = (
    <View className="gap-2">
      <Text className="text-lg font-semibold text-foreground">
        {(view === "day" ? anchor : selected).toLocaleDateString(undefined, {
          weekday: "long",
          month: "long",
          day: "numeric",
        })}
      </Text>
      {dayAgenda.length === 0 ? (
        <Text className="text-sm text-muted-foreground">No appointments this day.</Text>
      ) : (
        dayAgenda.map((a) => (
          <AgendaItem
            key={a.id}
            appointment={a}
            patient={patients[a.patient_id]}
            department={deptName(a.department_id)}
            onPress={() => openAppointment(a)}
          />
        ))
      )}
    </View>
  );

  const toolbar = (
    <View className="flex-row flex-wrap items-center justify-between gap-3">
      <FilterStrip
        variant="segment"
        options={VIEWS}
        value={view}
        onChange={(v) => setView(v as CalendarView)}
        accessibilityLabel="Calendar view"
      />
      <View className="flex-row items-center gap-1">
        <HapticPressable
          onPress={goToday}
          accessibilityRole="button"
          className="h-11 justify-center rounded-full bg-card px-4 active:opacity-70"
        >
          <Text className="text-sm font-medium text-foreground">Today</Text>
        </HapticPressable>
        <HapticPressable
          onPress={() => go(-1)}
          accessibilityRole="button"
          accessibilityLabel="Previous"
          className="h-11 w-11 items-center justify-center rounded-full bg-card active:opacity-70"
        >
          <IconSymbol name="chevron.left" size={16} color={muted} />
        </HapticPressable>
        <HapticPressable
          onPress={() => go(1)}
          accessibilityRole="button"
          accessibilityLabel="Next"
          className="h-11 w-11 items-center justify-center rounded-full bg-card active:opacity-70"
        >
          <IconSymbol name="chevron.right" size={16} color={muted} />
        </HapticPressable>
      </View>
    </View>
  );

  const weekStart = startOfWeek(anchor);
  const stripDays = weekDays(weekStart, 7);
  const weekStrip = (
    <View className="flex-row gap-1.5">
      {stripDays.map((d) => {
        const isSel = sameDay(d, selected);
        const count = appointments.filter((a) => sameDay(new Date(a.scheduled_at), d)).length;
        return (
          <HapticPressable
            key={d.toISOString()}
            onPress={() => setSelected(d)}
            accessibilityRole="button"
            accessibilityState={{ selected: isSel }}
            accessibilityLabel={`${d.toDateString()}, ${count} appointments`}
            className={cn("flex-1 items-center gap-1 rounded-2xl py-2.5", isSel ? "bg-primary" : "bg-card")}
            style={{ borderCurve: "continuous" }}
          >
            <Text className={cn("text-xs", isSel ? "text-primary-foreground/80" : "text-muted-foreground")}>
              {d.toLocaleDateString(undefined, { weekday: "narrow" })}
            </Text>
            <Text className={cn("text-base font-semibold tabular-nums", isSel ? "text-primary-foreground" : "text-foreground")}>
              {d.getDate()}
            </Text>
            <View className={cn("h-1.5 w-1.5 rounded-full", count ? (isSel ? "bg-primary-foreground" : "bg-primary") : "bg-transparent")} />
          </HapticPressable>
        );
      })}
    </View>
  );

  let body: React.ReactNode;
  if (view === "month") {
    const grid = (
      <MonthGrid
        anchor={anchor}
        selected={selected}
        appointments={appointments}
        patients={patients}
        compact={!md}
        onSelectDay={setSelected}
      />
    );
    body = lg ? (
      <View className="flex-row items-start gap-3">
        <View style={{ flex: 2.2 }}>{grid}</View>
        <View className="flex-1">{agenda}</View>
      </View>
    ) : (
      <>
        {grid}
        {agenda}
      </>
    );
  } else if (md) {
    const days = view === "day" ? [anchor] : stripDays;
    const grid = (
      <WeekGrid
        start={days[0]}
        days={days}
        appointments={appointments}
        patients={patients}
        onPressAppointment={openAppointment}
        onPressSlot={(day, hour) => canBook && book(day, hour)}
      />
    );
    body =
      lg && view === "week" ? (
        <View className="flex-row items-start gap-3">
          <View style={{ flex: 2.2 }}>{grid}</View>
          <View className="flex-1">{agenda}</View>
        </View>
      ) : (
        <>
          {grid}
          {view === "week" ? agenda : null}
        </>
      );
  } else {
    body = (
      <>
        {view === "week" ? weekStrip : null}
        {agenda}
      </>
    );
  }

  return (
    <ScreenLayout config={config}>
      <ScreenLayoutContent refreshing={refreshing}>
        <View className="gap-3 pb-8 pt-2">
          {toolbar}
          {body}
        </View>
      </ScreenLayoutContent>
    </ScreenLayout>
  );
}
