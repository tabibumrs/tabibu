import React from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { Button } from "@/components/ui/button";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";
import { withAlpha } from "@/lib/color";
import { relativeDate } from "@/lib/format";
import { useNotificationsStore } from "@/store/notifications-store";
import type { InboxItem } from "@/types/notifications";
import { LIST_CARD_BODY_HEIGHT, SectionCard } from "./section-card";

/** Icon per notification type prefix (lab.result → flask, bill.* → money…). */
export function notificationIcon(type: string): string {
  if (type.startsWith("lab") || type.includes("result")) return "flask.fill";
  if (type.startsWith("bill") || type.includes("payment")) return "banknote";
  if (type.includes("appointment")) return "calendar";
  if (type.includes("stock") || type.startsWith("inventory")) return "shippingbox.fill";
  if (type.includes("queue") || type.includes("triage")) return "person.3.fill";
  return "bell.fill";
}

/** The latest few notifications from the signed-in person's inbox, with a
 * way through to the full list. */
export function NotificationsCard() {
  const inbox = useNotificationsStore((s) => s.inbox);
  const unread = useNotificationsStore((s) => s.unread);
  return (
    <SectionCard
      title="Recent notifications"
      subtitle={unread ? `${unread} unread` : undefined}
      bodyHeight={LIST_CARD_BODY_HEIGHT}
      trailing={
        <Button
          variant="link"
          size="sm"
          className="h-auto min-h-0 p-0"
          textClassName="text-sm"
          onPress={() => router.push("/notifications" as never)}
        >
          See all
        </Button>
      }
    >
      {inbox.length === 0 ? (
        <Text className="py-3 text-sm text-muted-foreground">You&apos;re all caught up.</Text>
      ) : (
        <View>
          {inbox.slice(0, 8).map((n) => (
            <NotificationRow key={n.id} notification={n} />
          ))}
        </View>
      )}
    </SectionCard>
  );
}

function NotificationRow({ notification: n }: { notification: InboxItem }) {
  const primary = useThemeColor("primary");
  const muted = useThemeColor("muted-foreground");
  const markRead = useNotificationsStore((s) => s.markRead);
  const color = n.isRead ? muted : primary;
  return (
    <HapticPressable
      onPress={() => {
        void markRead(n.id);
        router.push("/notifications" as never);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${n.title}. ${n.body}`}
      className="flex-row items-center gap-3 py-3 active:opacity-70"
    >
      <View
        className="h-9 w-9 items-center justify-center rounded-full"
        style={{ backgroundColor: withAlpha(color, 0.15) }}
      >
        <IconSymbol name={notificationIcon(n.notificationType) as never} size={16} color={color} />
      </View>
      <View className="flex-1 gap-0.5">
        <Text
          className={n.isRead ? "text-sm text-foreground" : "text-sm font-semibold text-foreground"}
          numberOfLines={1}
        >
          {n.title}
        </Text>
        <Text className="text-sm text-muted-foreground" numberOfLines={1}>
          {n.body}
        </Text>
      </View>
      <Text className="text-xs text-muted-foreground">{relativeDate(n.createdAt)}</Text>
    </HapticPressable>
  );
}
