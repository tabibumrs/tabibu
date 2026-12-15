import { useMemo } from "react";
import { formatBytes, formatPct } from "@/lib/admin/format";
import { useAdminStore } from "@/store/admin-store";
import type { LiveSample } from "@/types/admin";
import type {
  SummaryCardConfig,
  SummaryCardLive,
} from "@/types/screen-layout";

/** Seconds each card's live sparkline spans — at 1 s ticks, a minute is
 * enough to read a trend without squeezing the line. */
const SPARK_WINDOW = 60;

/** The live series as one card's sparkline: only what it can show (plus one
 * point to enter from the left edge), not the full 10 minutes. */
function useSpark(
  pick: (p: LiveSample) => number,
): SummaryCardLive["chart"] {
  const live = useAdminStore((s) => s.live);
  return useMemo(() => {
    const from = (live.at(-1)?.time ?? 0) - SPARK_WINDOW * 1000;
    const firstIn = live.findIndex((p) => p.time >= from);
    const recent = firstIn < 0 ? [] : live.slice(Math.max(0, firstIn - 1));
    return recent.length > 1
      ? {
          type: "live",
          data: recent.map((p) => ({ time: p.time, value: pick(p) })),
          window: SPARK_WINDOW,
        }
      : undefined;
    // `pick` is a module-level function per card.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live]);
}

const pct = (v: number | null | undefined) =>
  v == null ? "—" : formatPct(v).replace("%", "");

const pickCpu = (p: LiveSample) => p.cpu;
const pickMem = (p: LiveSample) => p.mem;
const pickRpm = (p: LiveSample) => p.rpm;

function useCpuCard(): SummaryCardLive {
  const host = useAdminStore((s) => s.system?.host);
  const chart = useSpark(pickCpu);
  return {
    value: pct(host?.cpu_pct),
    unit: host ? "%" : undefined,
    subtitle: host
      ? `${host.cores} cores${host.load1 > 0 ? ` · load ${host.load1.toFixed(1)}` : ""}`
      : "Host",
    chart,
  };
}

function useMemoryCard(): SummaryCardLive {
  const host = useAdminStore((s) => s.system?.host);
  const chart = useSpark(pickMem);
  const memPct =
    host && host.mem_total > 0 ? (host.mem_used / host.mem_total) * 100 : null;
  return {
    value: pct(memPct),
    unit: host ? "%" : undefined,
    subtitle: host
      ? `${formatBytes(host.mem_used)} of ${formatBytes(host.mem_total, 0)}`
      : "Host",
    chart,
  };
}

function useDiskCard(): SummaryCardLive {
  const host = useAdminStore((s) => s.system?.host);
  const diskPct =
    host && host.disk_total > 0 ? (host.disk_used / host.disk_total) * 100 : null;
  return {
    value: pct(diskPct),
    unit: host ? "%" : undefined,
    subtitle: host
      ? `${formatBytes(host.disk_total - host.disk_used, 0)} free`
      : "Host",
    iconColor: diskPct != null && diskPct >= 90 ? "danger" : "warning",
  };
}

function useTrafficCard(): SummaryCardLive {
  const http = useAdminStore((s) => s.system?.http);
  const chart = useSpark(pickRpm);
  return {
    value: http ? Math.round(http.rpm) : "—",
    unit: http ? "req/min" : undefined,
    subtitle: http ? `${formatPct(http.error_pct)} errors` : "Requests",
    iconColor: http && http.error_pct >= 1 ? "danger" : "success",
    chart,
  };
}

/**
 * The Resources tab's header cards — the four numbers worth glancing at
 * (host CPU, memory, disk, traffic) from the live metrics socket's data in
 * admin-store. A constant: each card subscribes through its own `useLive`
 * hook, so the 1 s ticks re-render just these cards rather than the whole
 * admin screen (its config, tabs and header) — which on web blocked the main
 * thread long enough for ticks to queue and land in bursts. Dashes until the
 * first snapshot; the socket itself is opened by ResourcesDashboard while
 * the tab is visible.
 */
export const RESOURCE_CARDS: SummaryCardConfig[] = [
  {
    id: "cpu",
    title: "CPU",
    value: "—",
    icon: "cpu",
    iconColor: "info",
    useLive: useCpuCard,
  },
  {
    id: "memory",
    title: "Memory",
    value: "—",
    icon: "memorychip",
    iconColor: "primary",
    useLive: useMemoryCard,
  },
  {
    id: "disk",
    title: "Disk",
    value: "—",
    icon: "internaldrive",
    iconColor: "warning",
    useLive: useDiskCard,
  },
  {
    id: "traffic",
    title: "Traffic",
    value: "—",
    icon: "network",
    iconColor: "success",
    useLive: useTrafficCard,
  },
];
