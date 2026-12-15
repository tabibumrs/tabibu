import { Text, View } from "react-native";
import { Price } from "@/components/ui/price";
import { dayLabels } from "@/lib/dashboard/cards";
import { formatCompact } from "@/lib/format";
import { formatLabel } from "@/lib/forms";
import { useReferenceStore } from "@/store/reference-store";
import type { DashboardData } from "@/types/dashboard";
import { ChartCard } from "./chart-card";

/** The role's charts, in order — each only when its section came back. */
export function DashboardCharts({ data, wide }: { data: DashboardData; wide: boolean }) {
  const labels = dayLabels(data);
  const currency = useReferenceStore((s) => s.installation?.currency_code);
  const charts: React.ReactNode[] = [];

  if (data.patients) {
    const totalVisits =
      data.patients.flow_new.reduce((a, b) => a + b, 0) +
      data.patients.flow_returning.reduce((a, b) => a + b, 0);
    charts.push(
      <ChartCard
        key="flow"
        title="Patient flow"
        subtitle="Visits by first-time and returning patients"
        headline={
          <Text className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">
            {formatCompact(totalVisits)} <Text className="text-sm font-normal text-muted-foreground">visits</Text>
          </Text>
        }
        chart={{
          type: "line",
          labels,
          series: [
            { key: "returning", label: "Returning", values: data.patients.flow_returning, colorIndex: 1 },
            { key: "new", label: "New", values: data.patients.flow_new, colorIndex: 2 },
          ],
        }}
      />,
    );
  }
  if (data.billing) {
    charts.push(
      <ChartCard
        key="revenue"
        title="Revenue"
        subtitle="Billed against collected"
        headline={
          <Price
            amount={data.billing.collected.value}
            currency={currency}
            textClassName="text-3xl font-semibold tracking-tight tabular-nums"
          />
        }
        chart={{
          type: "area",
          labels,
          formatValue: formatCompact,
          series: [
            { key: "billed", label: "Billed", values: data.billing.billed.series ?? [], colorIndex: 3 },
            { key: "collected", label: "Collected", values: data.billing.collected.series ?? [], colorIndex: 1 },
          ],
        }}
      />,
    );
  }
  if (data.visits?.by_department?.length) {
    const depts = data.visits.by_department;
    charts.push(
      <ChartCard
        key="departments"
        title="Visits by department"
        subtitle={data.range.name === "month" ? "Last 30 days" : "Last 7 days"}
        chart={{
          type: "bar",
          labels: depts.map((d) => d.name),
          series: [{ key: "visits", label: "Visits", values: depts.map((d) => d.value), colorIndex: 1 }],
        }}
      />,
    );
  }
  if (data.queue) {
    const total = Math.max(1, data.queue.waiting.value);
    const byPriority = new Map((data.queue.by_priority ?? []).map((p) => [p.name, p.value]));
    charts.push(
      <ChartCard
        key="queue"
        title="Queue by priority"
        subtitle={`Average wait ${Math.round(data.queue.average_wait_mins)} min`}
        chart={{
          type: "ring",
          centerLabel: "waiting",
          rings: ["emergency", "urgent", "not_urgent"].map((p) => ({
            label: formatLabel(p),
            value: byPriority.get(p) ?? 0,
            maxValue: total,
          })),
        }}
      />,
    );
  }
  if (data.orders?.by_status?.length) {
    charts.push(
      <ChartCard
        key="orders"
        title="Orders"
        subtitle="Placed in this period, by status"
        chart={{
          type: "bar",
          labels: data.orders.by_status.map((s) => formatLabel(s.name)),
          series: [{ key: "orders", label: "Orders", values: data.orders.by_status.map((s) => s.value), colorIndex: 2 }],
        }}
      />,
    );
  }

  if (!wide) return <>{charts}</>;
  // Two per row on wide screens; an odd one out takes the full width.
  const rows: React.ReactNode[] = [];
  for (let i = 0; i < charts.length; i += 2) {
    rows.push(
      charts[i + 1] ? (
        <View key={i} className="flex-row items-stretch gap-3">
          <View className="flex-1">{charts[i]}</View>
          <View className="flex-1">{charts[i + 1]}</View>
        </View>
      ) : (
        charts[i]
      ),
    );
  }
  return <>{rows}</>;
}

