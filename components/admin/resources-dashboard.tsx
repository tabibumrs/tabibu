import React, { memo, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { useIsFocused } from "expo-router";
import { LiveLineChart, RingChart } from "@/components/ui/charts";
import { DataDetailList } from "@/components/ui/data";
import { FilterStrip } from "@/components/ui/filter-strip";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { StatusPill } from "@/components/ui/status-pill";
import { SectionCard } from "@/components/dashboard/section-card";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { useScreenLayout } from "@/components/screens/screen-layout";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { usePrivilege } from "@/hooks/use-privilege";
import { useThemeColor } from "@/hooks/use-theme-color";
import {
  formatBytes,
  formatDuration,
  formatPct,
  timeFrom,
  uptime,
} from "@/lib/admin/format";
import { JOB_STATUS, jobStatusMeta } from "@/lib/admin/job-status";
import { cn } from "@/lib/utils";
import { useAdminStore } from "@/store/admin-store";
import { useReferenceStore } from "@/store/reference-store";
import type { JobState, SystemSnapshot } from "@/types/admin";
import type { ConnectionStatus } from "@/lib/api/websocket-client";

/**
 * Admin → Resources: the server's health for whoever runs the installation,
 * live over /v1/admin/metrics/ws (store/admin-store.ts). Only the critical
 * signals — the headline numbers (CPU, memory, disk, traffic) are the tab's
 * summary cards in the screen header (app/(tabs)/admin/index.tsx); the body
 * covers traffic over time, the database, background jobs, the slowest
 * routes and the server process, with full logs one tap away.
 *
 * The socket is open only while this tab is the visible one, and the server
 * only samples while some admin has it open.
 */
export function ResourcesDashboard() {
  useMetricsConnection();
  const { md } = useBreakpoint();
  const system = useAdminStore((s) => s.system);
  const canViewLogs = usePrivilege("admin:logs:view");

  if (!system) return <DashboardSkeleton md={md} />;

  const traffic = <TrafficCard system={system} />;
  const database = <DatabaseCard system={system} />;
  const jobs = <JobsCard />;
  const routes = <SlowRoutesCard routes={system.http.slow_routes} />;
  const process = <ProcessCard system={system} />;
  const logs = canViewLogs ? <LogsLink /> : null;

  return (
    <View className="gap-3 pb-8">
      {md ? (
        <>
          {/* Stretched: the database card matches the traffic card's height. */}
          <View className="flex-row gap-3">
            <View style={{ flex: 1.6 }}>{traffic}</View>
            <View className="flex-1">
              <DatabaseCard system={system} className="flex-1" />
            </View>
          </View>
          <View className="flex-row items-start gap-3">
            <View className="gap-3" style={{ flex: 1.6 }}>
              {jobs}
              {routes}
            </View>
            <View className="flex-1 gap-3">
              {process}
              {logs}
            </View>
          </View>
        </>
      ) : (
        <>
          {traffic}
          {jobs}
          {database}
          {routes}
          {process}
          {logs}
        </>
      )}
    </View>
  );
}

/** Whether the Resources tab is what's on screen. */
function useResourcesVisible(): boolean {
  const focused = useIsFocused();
  const { activeTab } = useScreenLayout();
  return focused && activeTab === "resources";
}

/** Opens the metrics socket while this screen is focused and Resources is
 * the active tab; closes it otherwise. */
function useMetricsConnection() {
  const visible = useResourcesVisible();
  useEffect(() => {
    if (!visible) return;
    const { connectMetrics, disconnectMetrics } = useAdminStore.getState();
    connectMetrics();
    return disconnectMetrics;
  }, [visible]);
}

// ─── Live status ────────────────────────────────────────────────────────────

const STATUS_COPY: Record<ConnectionStatus, string> = {
  connected: "Live",
  connecting: "Connecting",
  disconnected: "Reconnecting",
};

function LiveBadge() {
  const status = useAdminStore((s) => s.metricsStatus);
  return (
    <View className="flex-row items-center gap-1.5 rounded-full bg-muted px-2.5 py-1">
      <View
        className={cn(
          "h-2 w-2 rounded-full",
          status === "connected" ? "bg-success" : "bg-warning",
        )}
      />
      <Text className="text-xs font-medium text-muted-foreground">
        {STATUS_COPY[status]}
      </Text>
    </View>
  );
}

// ─── Traffic ────────────────────────────────────────────────────────────────

/** Smallest 1, 2 or 5 × 10ⁿ at or above n (1 for n ≤ 1). */
function niceCeil(n: number): number {
  if (n <= 1) return 1;
  const pow = 10 ** Math.floor(Math.log10(n));
  const step = [1, 2, 5, 10].find((m) => m * pow >= n) ?? 10;
  return step * pow;
}

/** Seconds the traffic chart spans — the server's history depth. */
const TRAFFIC_WINDOW = 600;

function TrafficCard({ system }: { system: SystemSnapshot }) {
  const live = useAdminStore((s) => s.live);
  const visible = useResourcesVisible();
  const border = useThemeColor("border");
  const { md } = useBreakpoint();
  const data = useMemo(
    () => live.map((p) => ({ time: p.time, value: Math.round(p.rpm) })),
    [live],
  );
  // Requests can't go negative, so the axis starts at 0. The top is
  // rounded up to a nice step (1, 2, 5 × 10ⁿ) so it only moves when the
  // scale really changes — a ceiling tracking the exact max re-tweened the
  // domain (and redrew the paths every frame for it) on every 1 s tick.
  const max = data.reduce((m, d) => Math.max(m, d.value), 0);
  const ceiling = niceCeil(max * 1.1);
  const yDomain = useMemo<[number, number]>(() => [0, ceiling], [ceiling]);

  return (
    <SectionCard
      title="Traffic"
      subtitle="Requests per minute · last 10 min"
      trailing={<LiveBadge />}
    >
      {data.length > 1 ? (
        // Its own clock drifts the line left between 1 s ticks; paused while
        // the tab is hidden so the frame callback isn't spent off screen.
        <LiveLineChart
          data={data}
          window={TRAFFIC_WINDOW}
          maxPoints={TRAFFIC_WINDOW}
          yDomain={yDomain}
          paused={!visible}
          height={md ? 300 : 220}
          curve="monotone"
          accessibilityLabel="Requests per minute"
        >
          <LiveLineChart.Grid />
          <LiveLineChart.Area />
          <LiveLineChart.Line />
          <LiveLineChart.Tip pulse />
          <LiveLineChart.Tooltip
            formatValue={(v) => `${Math.round(v)} req/min`}
          />
          <LiveLineChart.YAxis
            // Left-aligned so the labels start on the card's content edge,
            // in line with the title and the figures below.
            className="items-start"
            ticks={3}
            formatValue={(v) => String(Math.round(v))}
          />
          <LiveLineChart.XAxis
            ticks={3}
            formatTick={(ago) =>
              ago <= 0 ? "now" : `-${Math.round(ago / 60)} min`
            }
          />
        </LiveLineChart>
      ) : (
        <View
          className="items-center justify-center rounded-2xl bg-muted/50"
          style={{ height: 120, borderColor: border }}
        >
          <Text className="text-sm text-muted-foreground">
            Collecting samples…
          </Text>
        </View>
      )}
      <View className="flex-row gap-2">
        <Figure
          label="p95 latency"
          value={formatDuration(system.http.p95_ms)}
        />
        <Figure
          label="Errors"
          value={formatPct(system.http.error_pct)}
          tone={system.http.error_pct >= 1 ? "danger" : undefined}
        />
        <Figure label="Uptime" value={uptime(system.process.started_at)} />
      </View>
    </SectionCard>
  );
}

function Figure({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "danger" | "warning";
}) {
  return (
    <View className="flex-1 gap-0.5 rounded-2xl bg-muted/60 px-3 py-2.5 border-continuous">
      <Text className="text-xs text-muted-foreground" numberOfLines={1}>
        {label}
      </Text>
      <Text
        className={cn(
          "text-base font-semibold tabular-nums",
          tone === "danger"
            ? "text-danger"
            : tone === "warning"
              ? "text-warning"
              : "text-foreground",
        )}
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
}

// ─── Database ───────────────────────────────────────────────────────────────

function DatabaseCard({
  system,
  className,
}: {
  system: SystemSnapshot;
  className?: string;
}) {
  const db = system.database;
  const { lg, xl } = useBreakpoint();
  // One ring: connections in use, out of the pool. max_open 0 means
  // "unlimited" to database/sql — measure against what's actually open
  // instead. Open/idle are in the stats beside it.
  const ceiling = db.max_open > 0 ? db.max_open : Math.max(db.open, 1);
  const pool = [{ label: "In use", value: db.in_use, maxValue: ceiling }];

  return (
    <SectionCard
      className={className}
      title="Database"
      subtitle={db.max_open > 0 ? `Pool of ${db.max_open}` : "Unlimited pool"}
      trailing={
        <StatusPill
          status={db.up ? "up" : "down"}
          tone={db.up ? "success" : "danger"}
          label={db.up ? "Reachable" : "Unreachable"}
          size="sm"
        />
      }
    >
      <View className="flex-col lg:flex-row w-full items-start lg:items-center justify-between gap-2">
        <RingChart
          data={pool}
          size={xl ? 250 : lg ? 220 : 200}
          className="w-full md:w-auto shrink-0"
          startAngle={-135}
          endAngle={135}
          strokeWidth={18}
        >
          <RingChart.Ring
            index={0}
            colorIndex={1}
            segments={gaugeSegments(ceiling)}
            segmentGap={6}
          />
          <RingChart.Center
            defaultLabel="in use"
            formatValue={(v) => String(Math.round(v))}
          />
        </RingChart>
        <View className="w-auto gap-2">
          <Stat
            label="Connections"
            value={`${db.in_use} in use · ${db.idle} idle`}
          />
          <Stat label="Query p95" value={formatDuration(db.query_p95_ms)} />
          <Stat
            label="Waited for a connection"
            value={
              db.wait_count > 0
                ? `${db.wait_count}× · ${formatDuration(db.wait_ms)}`
                : "Never"
            }
          />
        </View>
      </View>
      {db.slow_tables?.length ? (
        // mt-auto soaks up the spare height when the card is stretched to
        // the traffic card's, pinning this list to the bottom edge.
        <View className="mt-auto gap-1">
          <Text className="text-xs font-medium text-muted-foreground">
            Slowest tables
          </Text>
          {db.slow_tables.map((t) => (
            <View
              key={`${t.op}-${t.table}`}
              className="flex-row items-center justify-between gap-2 py-1"
            >
              <Text
                className="flex-1 text-xs text-foreground"
                numberOfLines={1}
              >
                {t.op} {t.table}
              </Text>
              <Text className="text-xs tabular-nums text-muted-foreground">
                {formatDuration(t.p95_ms)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </SectionCard>
  );
}

/** Past this many, segments get too thin to read as a count. */
const GAUGE_MAX_SEGMENTS = 24;

/** One segment per connection, capped. */
function gaugeSegments(max: number): number {
  return Math.max(1, Math.min(Math.round(max), GAUGE_MAX_SEGMENTS));
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="gap-0.5">
      <Text className="text-xs text-muted-foreground">{label}</Text>
      <Text className="text-sm font-medium tabular-nums text-foreground">
        {value}
      </Text>
    </View>
  );
}

// ─── Background jobs ────────────────────────────────────────────────────────

// Memoized: it reads jobs from the store itself, so the dashboard's 1 s
// re-render (a new `system`) has nothing to give it.
const JobsCard = memo(function JobsCard() {
  const jobs = useAdminStore((s) => s.jobs);
  const statuses = useReferenceStore((s) => s.enums.job_status);
  const [filter, setFilter] = useState("all");

  // Re-render each minute so "ran 4 min ago" stays true between job events.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const options = [
    { label: "All", value: "all", count: jobs.length },
    ...(statuses?.length ? statuses : Object.keys(JOB_STATUS)).map((s) => ({
      label: jobStatusMeta(s).label,
      value: s,
      count: jobs.filter((j) => j.status === s).length,
    })),
  ].filter((o) => o.value === "all" || o.count > 0);
  const shown =
    filter === "all" ? jobs : jobs.filter((j) => j.status === filter);
  const failing = jobs.filter(
    (j) => j.status === "failed" || j.status === "stopped",
  ).length;

  return (
    <SectionCard
      title="Background jobs"
      subtitle={
        jobs.length === 0
          ? "None scheduled"
          : failing > 0
            ? `${failing} need${failing === 1 ? "s" : ""} attention`
            : `${jobs.length} scheduled · all healthy`
      }
    >
      {jobs.length > 1 ? (
        <FilterStrip options={options} value={filter} onChange={setFilter} />
      ) : null}
      <View>
        {shown.map((job) => (
          <JobRow key={job.name} job={job} now={now} />
        ))}
        {jobs.length === 0 ? (
          <Text className="py-3 text-sm text-muted-foreground">
            No background jobs are enabled on this server.
          </Text>
        ) : null}
      </View>
    </SectionCard>
  );
});

function JobRow({
  job,
  now,
}: {
  job: JobState;
  now: number;
}) {
  const meta = jobStatusMeta(job.status);
  const color = useThemeColor(
    meta.tone === "neutral" ? "muted-foreground" : meta.tone,
  );
  const lastRun = job.last_finished
    ? `Ran ${timeFrom(job.last_finished, now)} · ${formatDuration(job.last_duration_ms)}`
    : "Not run yet";
  const nextRun =
    job.status === "running"
      ? "Running now"
      : job.status === "stopped"
        ? "Won't run again until restart"
        : job.next_run
          ? `Next ${timeFrom(job.next_run, now)}`
          : `Every ${formatDuration(job.interval_ms)}`;

  return (
    // Rows part by spacing alone — no breaker lines between jobs.
    <View className="gap-1.5 py-2.5">
      <View className="flex-row items-center gap-3">
        <View className="h-9 w-9 items-center justify-center rounded-xl bg-muted border-continuous">
          {job.status === "running" ? (
            <Spinner size="sm" />
          ) : (
            <IconSymbol name={meta.icon as never} size={16} color={color} />
          )}
        </View>
        <View className="flex-1 gap-0.5">
          <Text
            className="text-sm font-semibold text-foreground"
            numberOfLines={1}
          >
            {job.name}
          </Text>
          <Text className="text-xs text-muted-foreground" numberOfLines={1}>
            {lastRun} · {nextRun}
          </Text>
        </View>
        <StatusPill
          status={job.status}
          tone={meta.tone}
          label={meta.label}
          size="sm"
        />
      </View>
      {job.last_error &&
      (job.status === "failed" || job.status === "stopped") ? (
        <Text
          className="ms-12 rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger"
          numberOfLines={3}
        >
          {job.last_error}
        </Text>
      ) : null}
    </View>
  );
}

// ─── Slowest routes ─────────────────────────────────────────────────────────

// Takes the list itself — the store keeps its reference between the
// once-a-minute refreshes, so memo skips the 1 s ticks.
const SlowRoutesCard = memo(function SlowRoutesCard({
  routes = [],
}: {
  routes?: SystemSnapshot["http"]["slow_routes"];
}) {
  return (
    <SectionCard title="Slowest routes" subtitle="p95 since start">
      {routes.length === 0 ? (
        <Text className="text-sm text-muted-foreground">
          Not enough traffic yet.
        </Text>
      ) : (
        <View>
          {routes.map((r) => (
            <View
              key={`${r.method} ${r.route}`}
              className="flex-row items-center gap-3 py-2.5"
            >
              <Text className="w-14 text-xs font-semibold text-muted-foreground">
                {r.method}
              </Text>
              <View className="flex-1 gap-0.5">
                <Text
                  className="text-sm text-foreground"
                  numberOfLines={1}
                >
                  {r.route}
                </Text>
                <Text className="text-xs text-muted-foreground">
                  {r.count.toLocaleString()} requests
                  {r.errors > 0 ? ` · ${r.errors} errors` : ""}
                </Text>
              </View>
              <Text className="text-sm font-semibold tabular-nums text-foreground">
                {formatDuration(r.p95_ms)}
              </Text>
            </View>
          ))}
        </View>
      )}
    </SectionCard>
  );
});

// ─── Server process ─────────────────────────────────────────────────────────

function ProcessCard({ system }: { system: SystemSnapshot }) {
  const p = system.process;
  const items = [
    { key: "cpu", label: "CPU", value: <Value text={formatPct(p.cpu_pct)} /> },
    { key: "rss", label: "Memory", value: <Value text={formatBytes(p.rss)} /> },
    { key: "heap", label: "Heap", value: <Value text={formatBytes(p.heap)} /> },
    {
      key: "goroutines",
      label: "Goroutines",
      value: <Value text={String(p.goroutines)} />,
    },
    {
      key: "fds",
      label: "Open files",
      value: <Value text={`${p.open_fds} of ${p.max_fds.toLocaleString()}`} />,
    },
    {
      key: "started",
      label: "Started",
      value: <Value text={new Date(p.started_at).toLocaleString()} />,
    },
  ];
  return (
    <SectionCard title="Server process" subtitle="tabibu-server">
      <DataDetailList items={items} maxColumns={1} />
    </SectionCard>
  );
}

function Value({ text }: { text: string }) {
  return (
    <Text className="text-sm tabular-nums text-foreground" numberOfLines={1}>
      {text}
    </Text>
  );
}

// ─── Logs link ──────────────────────────────────────────────────────────────

const LogsLink = memo(function LogsLink() {
  return (
    <ListGroup>
      <ListRow
        icon="doc.text"
        title="Live logs"
        subtitle="Server and access logs, streaming"
        href={"/admin/logs" as never}
      />
    </ListGroup>
  );
});

// ─── Loading ────────────────────────────────────────────────────────────────

function DashboardSkeleton({ md }: { md: boolean }) {
  const card = (h: number) => (
    <Skeleton className="w-full rounded-3xl" style={{ height: h }} />
  );
  return (
    <View className="gap-3 pb-8 pt-2">
      {md ? (
        <View className="flex-row gap-3">
          <View style={{ flex: 1.6 }}>{card(300)}</View>
          <View className="flex-1">{card(300)}</View>
        </View>
      ) : (
        card(300)
      )}
      {card(220)}
    </View>
  );
}
