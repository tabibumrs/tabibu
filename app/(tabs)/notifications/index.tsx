import { useCallback, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import {
  ScreenLayoutTabs,
  ScreenTabs,
  ScreenLayoutScrollView,
} from "@/components/screens/screen-layout-tabs";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { notificationIcon } from "@/components/dashboard/notifications-card";
import { DataSkeletonRow } from "@/components/ui/data";
import { EmptyState } from "@/components/ui/empty-state";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";
import { withAlpha } from "@/lib/color";
import { openNotification } from "@/lib/notifications/open";
import { cn } from "@/lib/utils";
import { useNotificationsStore } from "@/store/notifications-store";
import type { SummaryCardConfig } from "@/types/screen-layout";
import type { InboxItem } from "@/types/notifications";

function dayHeading(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}

function groupByDay(items: InboxItem[]): [string, InboxItem[]][] {
  const groups = new Map<string, InboxItem[]>();
  for (const n of items) {
    const key = dayHeading(n.createdAt);
    groups.set(key, [...(groups.get(key) ?? []), n]);
  }
  return [...groups.entries()];
}

function Row({ n }: { n: InboxItem }) {
  const primary = useThemeColor("primary");
  const muted = useThemeColor("muted-foreground");
  const markRead = useNotificationsStore((s) => s.markRead);
  const color = n.isRead ? muted : primary;
  return (
    <HapticPressable
      onPress={() => {
        void markRead(n.id);
        openNotification(n);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${n.isRead ? "" : "Unread. "}${n.title}. ${n.body}`}
      className="flex-row items-start gap-3 rounded-2xl px-4 py-3.5 active:bg-muted/60"
      style={{ borderCurve: "continuous" }}
    >
      <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: withAlpha(color, 0.14) }}>
        <IconSymbol name={notificationIcon(n.notificationType) as never} size={17} color={color} />
      </View>
      <View className="flex-1 gap-0.5">
        <View className="flex-row items-center gap-2">
          <Text className={cn("flex-1 text-base text-foreground", !n.isRead && "font-semibold")} numberOfLines={1}>
            {n.title}
          </Text>
          <Text className="text-xs text-muted-foreground tabular-nums">
            {new Date(n.createdAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
          </Text>
        </View>
        <Text className="text-sm text-muted-foreground" numberOfLines={2}>
          {n.body}
        </Text>
      </View>
      {!n.isRead ? <View className="mt-2 h-2 w-2 rounded-full bg-primary" /> : null}
    </HapticPressable>
  );
}

function Inbox({ unreadOnly, loaded }: { unreadOnly: boolean; loaded: boolean }) {
  const inbox = useNotificationsStore((s) => s.inbox);
  const items = useMemo(() => (unreadOnly ? inbox.filter((n) => !n.isRead) : inbox), [inbox, unreadOnly]);
  return (
    <ScreenLayoutScrollView>
      <View className="gap-4 pb-8 pt-2">
        {!loaded ? (
          <>
            <DataSkeletonRow />
            <DataSkeletonRow />
            <DataSkeletonRow />
          </>
        ) : items.length === 0 ? (
          <EmptyState size="sm">
            <EmptyState.Header>
              <EmptyState.Title>{unreadOnly ? "No unread notifications" : "All caught up"}</EmptyState.Title>
              <EmptyState.Description>
                {unreadOnly ? "You've read everything." : "No notifications yet."}
              </EmptyState.Description>
            </EmptyState.Header>
          </EmptyState>
        ) : (
          groupByDay(items).map(([day, list]) => (
            <View key={day} className="gap-1">
              <Text className="px-1 text-sm font-medium text-muted-foreground">{day}</Text>
              <View className="rounded-3xl bg-card py-1" style={{ borderCurve: "continuous" }}>
                {list.map((n) => (
                  <Row key={n.id} n={n} />
                ))}
              </View>
            </View>
          ))
        )}
      </View>
    </ScreenLayoutScrollView>
  );
}

/**
 * Notifications — the signed-in person's inbox (GET /notifications),
 * grouped by day. Tapping one marks it read and opens what it's about
 * (lib/notifications/open.ts); "Mark all read" clears the badge.
 */
export default function NotificationsScreen() {
  const fetchInbox = useNotificationsStore((s) => s.fetchInbox);
  const markAllRead = useNotificationsStore((s) => s.markAllRead);
  const unread = useNotificationsStore((s) => s.unread);
  const total = useNotificationsStore((s) => s.inboxMeta?.total);
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void fetchInbox().finally(() => setLoaded(true));
    }, [fetchInbox]),
  );

  const cards: SummaryCardConfig[] = [
    { id: "unread", title: "Unread", value: unread, icon: "bell.badge.fill", iconColor: "primary", subtitle: "Waiting for you" },
    { id: "all", title: "All", value: total ?? "—", icon: "tray.full", iconColor: "info", subtitle: "In your inbox" },
  ];

  const config: ScreenLayoutConfig = {
    module: "notifications",
    title: "Notifications",
    subtitle: unread ? `${unread} unread` : "Alerts and updates",
    summaryCards: cards,
    tabs: [
      { id: "all", label: "All" },
      { id: "unread", label: "Unread" },
    ],
    actions: [
      { label: "Mark all read", icon: "checkmark.circle", primary: true, disabled: unread === 0, onPress: () => void markAllRead() },
      { label: "Refresh", icon: "arrow.clockwise", onPress: () => void fetchInbox() },
    ],
  };

  return (
    <ScreenLayoutTabs config={config}>
      <ScreenTabs.Tab name="all">
        <Inbox unreadOnly={false} loaded={loaded} />
      </ScreenTabs.Tab>
      <ScreenTabs.Tab name="unread">
        <Inbox unreadOnly loaded={loaded} />
      </ScreenTabs.Tab>
    </ScreenLayoutTabs>
  );
}
