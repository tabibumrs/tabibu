import React, { useEffect, useMemo, useState } from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { useIsFocused } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FlashList } from "@shopify/flash-list";
import {
  ScreenLayout,
  type ScreenLayoutConfig,
} from "@/components/screens/screen-layout";
import {
  HEADER_TOP_EXTRA,
  TOP_BAR_H,
} from "@/components/screens/screen-layout/constants";
import { FilterStrip } from "@/components/ui/filter-strip";
import { StatusPill, type StatusTone } from "@/components/ui/status-pill";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { usePrivilege } from "@/hooks/use-privilege";
import { cn } from "@/lib/utils";
import { useAdminStore, type LogFile, type LogLine } from "@/store/admin-store";
import { useDraftsStore } from "@/store/drafts-store";

const LEVEL_TONE: Record<string, StatusTone> = {
  ERROR: "danger",
  FATAL: "danger",
  WARN: "warning",
  WARNING: "warning",
  INFO: "info",
  SUCCESS: "success",
  DEBUG: "neutral",
};

function statusClass(status?: number): string | undefined {
  return status ? `${Math.floor(status / 100)}xx` : undefined;
}

/** Height of the pinned file switch + filter pills (headerExtra). */
const CONTROLS_H = 112;

const STATUS_TONE: Record<string, StatusTone> = {
  "2xx": "success",
  "3xx": "info",
  "4xx": "warning",
  "5xx": "danger",
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * "2026-10-24T19:26:44.760+03:00" (access) or "2026/10/24 19:26:44"
 * (server) → { date: "24 Oct", time: "19:26:44" }. Read as written — the
 * server's wall clock — rather than converted, so it matches the file.
 * The year only shows when it isn't this one.
 */
function stamp(raw?: string): { date: string; time: string } {
  if (!raw) return { date: "", time: "" };
  const m = /(\d{4})[-/](\d{2})[-/](\d{2})[T ](\d{2}:\d{2}:\d{2})/.exec(raw);
  if (!m) return { date: "", time: raw };
  const [, y, mo, d, time] = m;
  const year = Number(y) === new Date().getFullYear() ? "" : ` ${y}`;
  return { date: `${Number(d)} ${MONTHS[Number(mo) - 1]}${year}`, time };
}

function Timestamp({ raw }: { raw?: string }) {
  const { date, time } = stamp(raw);
  return (
    <View className="w-20">
      <Text
        className="font-mono text-[10px] text-muted-foreground"
        numberOfLines={1}
      >
        {date}
      </Text>
      <Text
        className="font-mono text-xs text-muted-foreground"
        numberOfLines={1}
      >
        {time}
      </Text>
    </View>
  );
}

/**
 * Admin → Resources → Live logs: the server's own log files, streaming over
 * /v1/admin/metrics/logs/ws (admin-store's logs socket, open only while
 * this screen is focused). Server = Pine's plain log (level + message);
 * Access = the structured request log (method, path, status, latency).
 * The stream is a fixed-height console under the pinned controls, oldest at
 * the top: it follows the newest line while you're at the bottom and stays
 * put once you scroll up to read. The last 500 lines are kept.
 */
export default function AdminLogsScreen() {
  const canViewLogs = usePrivilege("admin:logs:view");
  const focused = useIsFocused();
  const status = useAdminStore((s) => s.logsStatus);
  const file = useAdminStore((s) => s.logFile);
  const lines = useAdminStore((s) => s.logLines);
  const paused = useAdminStore((s) => s.logsPaused);
  // Keyed by file: a switch changes what the filter values mean, so a filter
  // picked on the other file reads as "all".
  const { height: windowH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { md } = useBreakpoint();
  const totalCount = useDraftsStore((s) => s.totalCount);
  // Everything below the expanded header, less the floating tab bar on
  // mobile, so the page itself never scrolls — only the console does.
  const consoleH = Math.max(
    240,
    windowH -
      (TOP_BAR_H + insets.top + HEADER_TOP_EXTRA + CONTROLS_H) -
      (totalCount > 0 ? 60 : 0) -
      (md ? 72 : 120),
  );
  const [picked, setPicked] = useState({ file, value: "all" });
  const filter = picked.file === file ? picked.value : "all";
  const setFilter = (value: string) => setPicked({ file, value });

  useEffect(() => {
    if (!focused || !canViewLogs) return;
    const { connectLogs, disconnectLogs } = useAdminStore.getState();
    connectLogs();
    return disconnectLogs;
  }, [focused, canViewLogs]);

  const keyOf = (line: LogLine) =>
    file === "access" ? statusClass(line.status) : line.level;

  const options = useMemo(() => {
    const counts = new Map<string, number>();
    for (const line of lines) {
      const k = keyOf(line);
      if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return [
      { label: "All", value: "all", count: lines.length },
      ...[...counts.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([value, count]) => ({ label: value, value, count })),
    ];
    // keyOf only depends on `file`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, file]);

  const shown = useMemo(() => {
    const filtered =
      filter === "all" ? lines : lines.filter((l) => keyOf(l) === filter);
    return filtered;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, filter, file]);

  const config: ScreenLayoutConfig = {
    module: "admin",
    title: "Live logs",
    subtitle:
      status === "connected"
        ? paused
          ? "Paused"
          : "Streaming"
        : status === "connecting"
          ? "Connecting…"
          : "Reconnecting…",
    showBack: true,
    // File switch + level/status filters stay pinned above the stream.
    headerExtra: canViewLogs ? (
      <View className="gap-3 pb-2">
        <FilterStrip
          variant="segment"
          options={[
            { value: "server", label: "Server" },
            { value: "access", label: "Access" },
          ]}
          value={file}
          onChange={(v) => useAdminStore.getState().setLogFile(v as LogFile)}
          accessibilityLabel="Log file"
        />
        <FilterStrip options={options} value={filter} onChange={setFilter} />
      </View>
    ) : undefined,
    headerExtraHeight: canViewLogs ? CONTROLS_H : undefined,
    actions: canViewLogs
      ? [
          {
            label: paused ? "Resume" : "Pause",
            icon: paused ? "play.fill" : "pause.fill",
            onPress: () => useAdminStore.getState().setLogsPaused(!paused),
          },
          {
            label: "Clear",
            icon: "trash",
            onPress: () => useAdminStore.getState().clearLogs(),
          },
        ]
      : [],
  };

  if (!canViewLogs) {
    return (
      <ScreenLayout config={config}>
        <Text className="px-1 pt-4 text-sm text-muted-foreground">
          You don&apos;t have access to the server logs.
        </Text>
      </ScreenLayout>
    );
  }

  return (
    <ScreenLayout config={config}>
      <View
        style={{ height: consoleH }}
        className="overflow-hidden rounded-2xl border border-border bg-card"
      >
        <FlashList<LogLine>
          data={shown}
          keyExtractor={(l) => String(l.id)}
          getItemType={() => file}
          nestedScrollEnabled
          maintainVisibleContentPosition={{
            startRenderingFromBottom: true,
            autoscrollToBottomThreshold: 0.2,
          }}
          ListEmptyComponent={
            <Text className="px-4 py-6 text-center text-sm text-muted-foreground">
              {status === "connected"
                ? "No log lines yet."
                : "Connecting to the server…"}
            </Text>
          }
          renderItem={({ item }) =>
            file === "access" ? (
              <AccessRow line={item} />
            ) : (
              <ServerRow line={item} />
            )
          }
        />
      </View>
    </ScreenLayout>
  );
}

function ServerRow({ line }: { line: LogLine }) {
  return (
    <View
      className={cn(
        "flex-row items-start gap-3 px-4 py-2.5",
      )}
    >
      <Timestamp raw={line.time} />
      <View className="flex-1 gap-1">
        {line.level ? (
          <StatusPill
            status={line.level.toLowerCase()}
            tone={LEVEL_TONE[line.level] ?? "neutral"}
            label={line.level}
            size="sm"
          />
        ) : null}
        <Text className="font-mono text-xs text-foreground" selectable>
          {line.message}
        </Text>
      </View>
    </View>
  );
}

function AccessRow({ line }: { line: LogLine }) {
  const cls = statusClass(line.status);
  return (
    <View
      className={cn(
        "flex-row items-center gap-3 px-4 py-2.5",
      )}
    >
      <Timestamp raw={line.time} />
      <Text className="w-12 font-mono text-xs font-semibold text-muted-foreground">
        {line.method ?? ""}
      </Text>
      <Text
        className="flex-1 font-mono text-xs text-foreground"
        numberOfLines={1}
        selectable
      >
        {line.path ?? line.message}
      </Text>
      {cls ? (
        <StatusPill
          status={cls}
          tone={STATUS_TONE[cls] ?? "neutral"}
          label={String(line.status)}
          size="sm"
        />
      ) : null}
      {line.latencyMs != null ? (
        <Text className="w-16 text-right text-xs tabular-nums text-muted-foreground">
          {line.latencyMs < 1000
            ? `${Math.round(line.latencyMs)} ms`
            : `${(line.latencyMs / 1000).toFixed(1)} s`}
        </Text>
      ) : null}
    </View>
  );
}
