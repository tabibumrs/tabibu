import { useMemo, type ReactNode } from "react";
import { Text, View } from "react-native";
import { AreaChart, BarChart, LineChart, RingChart } from "@/components/ui/charts";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { SectionCard } from "./section-card";

export interface ChartSeries {
  key: string;
  label: string;
  values: number[];
  colorIndex?: 1 | 2 | 3 | 4 | 5;
}

export type ChartCardConfig =
  | {
      type: "line" | "area" | "bar";
      /** One label per point, shared by every series. */
      labels: string[];
      series: ChartSeries[];
      formatValue?: (v: number) => string;
    }
  | {
      type: "ring";
      /** Each ring is a value against its own target. */
      rings: { label: string; value: number; maxValue: number }[];
      centerLabel?: string;
    };

/**
 * ChartCard — a dashboard chart on the shared `SectionCard` surface, drawn
 * with components/ui/charts (never hand-built SVG). The config says which
 * chart and what series; the card owns the axes, legend and tooltip so
 * every dashboard chart reads the same (financial-analytics-*.png).
 */
export function ChartCard({
  title,
  subtitle,
  trailing,
  headline,
  chart,
  footer,
  className,
}: {
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
  /** The big figure above the chart. */
  headline?: ReactNode;
  chart: ChartCardConfig;
  footer?: ReactNode;
  className?: string;
}) {
  const { md } = useBreakpoint();
  const aspect = md ? 2.2 : 1.6;

  const rows = useMemo(() => {
    if (chart.type === "ring") return [];
    return chart.labels.map((label, i) => {
      const row: Record<string, string | number> = { x: label };
      for (const s of chart.series) row[s.key] = s.values[i] ?? 0;
      return row;
    });
  }, [chart]);

  // Counts and money never go below zero — pin the axis there, a little
  // headroom above the largest value.
  const yDomain = useMemo<[number, number] | undefined>(() => {
    if (chart.type === "ring") return undefined;
    const max = Math.max(1, ...chart.series.flatMap((s) => s.values));
    return [0, Math.ceil(max * 1.15)];
  }, [chart]);

  const empty =
    chart.type === "ring"
      ? chart.rings.every((r) => r.value === 0)
      : chart.series.every((s) => s.values.every((v) => v === 0));

  let body: ReactNode;
  if (empty) {
    body = (
      <View className="items-center justify-center rounded-2xl bg-muted/50" style={{ height: 120 }}>
        <Text className="text-sm text-muted-foreground">Nothing recorded in this period yet.</Text>
      </View>
    );
  } else if (chart.type === "ring") {
    body = (
      <RingChart data={chart.rings} size={md ? 220 : 190} strokeWidth={14} className="self-center">
        {chart.rings.map((_, i) => (
          <RingChart.Ring key={i} index={i} colorIndex={((i % 5) + 1) as 1 | 2 | 3 | 4 | 5} />
        ))}
        <RingChart.Center defaultLabel={chart.centerLabel} formatValue={(v) => String(Math.round(v))} />
        <RingChart.Legend />
      </RingChart>
    );
  } else {
    const fmt = chart.formatValue ?? ((v: number) => String(Math.round(v)));
    const labels = Object.fromEntries(chart.series.map((s) => [s.key, s.label]));
    const ticks = Math.min(chart.labels.length, md ? 7 : 4);
    if (chart.type === "bar") {
      body = (
        <BarChart data={rows} xDataKey="x" aspectRatio={aspect} barGap={0.35} accessibilityLabel={title}>
          <BarChart.Grid />
          {chart.series.map((s) => (
            <BarChart.Bar key={s.key} dataKey={s.key} colorIndex={s.colorIndex} cornerRadius={6} />
          ))}
          <BarChart.YAxis ticks={3} format={fmt} className="items-start" />
          <BarChart.XAxis ticks={ticks} />
          <BarChart.Tooltip formatValue={(v) => fmt(v)} />
          {chart.series.length > 1 ? <BarChart.Legend labels={labels} /> : null}
        </BarChart>
      );
    } else if (chart.type === "area") {
      body = (
        <AreaChart data={rows} xDataKey="x" aspectRatio={aspect} yDomain={yDomain} accessibilityLabel={title}>
          <AreaChart.Grid />
          {chart.series.map((s) => (
            <AreaChart.Area key={s.key} dataKey={s.key} colorIndex={s.colorIndex} />
          ))}
          <AreaChart.YAxis ticks={3} format={fmt} className="items-start" />
          <AreaChart.XAxis ticks={ticks} />
          <AreaChart.Tooltip formatValue={(v) => fmt(v)} />
          {chart.series.length > 1 ? <AreaChart.Legend labels={labels} /> : null}
        </AreaChart>
      );
    } else {
      body = (
        <LineChart data={rows} xDataKey="x" aspectRatio={aspect} curve="monotone" yDomain={yDomain} accessibilityLabel={title}>
          <LineChart.Grid />
          {chart.series.map((s, i) =>
            i === 0 ? <LineChart.Area key={`${s.key}-area`} dataKey={s.key} colorIndex={s.colorIndex} /> : null,
          )}
          {chart.series.map((s) => (
            <LineChart.Line key={s.key} dataKey={s.key} colorIndex={s.colorIndex} />
          ))}
          <LineChart.YAxis ticks={3} format={fmt} className="items-start" />
          <LineChart.XAxis ticks={ticks} />
          <LineChart.Tooltip formatValue={(v) => fmt(v)} />
          {chart.series.length > 1 ? <LineChart.Legend labels={labels} /> : null}
        </LineChart>
      );
    }
  }

  return (
    <SectionCard title={title} subtitle={subtitle} trailing={trailing} className={className}>
      {headline}
      {body}
      {footer}
    </SectionCard>
  );
}
