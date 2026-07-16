import { View, Text, StyleSheet } from "react-native";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { useNotificationsStore } from "@/store/notifications-store";
import type { NotificationPrefs } from "@/store/notifications-store";
import { useThemeColor } from "@/hooks/use-theme-color";
import { Switch } from "@/components/ui/switch/switch";

const CONFIG: ScreenLayoutConfig = {
  module: "settings",
  title: "Notifications",
  showBack: true,
  backLabel: "Settings",
};

const CHANNELS: {
  key: keyof NotificationPrefs;
  label: string;
  subtitle: string;
  sectionTitle: string;
}[] = [
  {
    key: "push",
    label: "Push Notifications",
    subtitle: "Receive alerts on this device",
    sectionTitle: "PUSH",
  },
  {
    key: "inApp",
    label: "In-App Notifications",
    subtitle: "Show banners while using the app",
    sectionTitle: "IN-APP",
  },
  {
    key: "email",
    label: "Email Notifications",
    subtitle: "Receive updates via email",
    sectionTitle: "EMAIL",
  },
  {
    key: "sms",
    label: "SMS Notifications",
    subtitle: "Receive text messages for urgent alerts",
    sectionTitle: "SMS",
  },
];

export default function NotificationsScreen() {
  const mutedFgColor = useThemeColor("muted-foreground");
  const prefs = useNotificationsStore((s) => s.prefs);
  const setNotificationPref = useNotificationsStore(
    (s) => s.setNotificationPref,
  );

  return (
    <ScreenLayout config={CONFIG}>
      {CHANNELS.map(({ key, label, subtitle, sectionTitle }) => (
        <View key={key} style={{ marginBottom: 24 }}>
          <Text style={[styles.sectionLabel, { color: mutedFgColor }]}>
            {sectionTitle}
          </Text>
          <View className="bg-card rounded-lg overflow-hidden border border-border">
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text
                  className="font-medium text-foreground"
                  style={{ fontSize: 16 }}
                >
                  {label}
                </Text>
                <Text
                  style={{ color: mutedFgColor, fontSize: 13, marginTop: 2 }}
                >
                  {subtitle}
                </Text>
              </View>
              <Switch
                value={prefs[key]}
                onValueChange={(v) => setNotificationPref(key, v)}
              />
            </View>
          </View>
        </View>
      ))}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.5,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
});
