import { SettingsScreen, SettingsSection, SettingsRow } from "@/components/settings";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { useNotificationsStore } from "@/store/notifications-store";

const CONFIG: ScreenLayoutConfig = {
  module: "settings",
  title: "Notifications",
  showBack: true,
};

const CHANNELS = [
  {
    key: "push" as const,
    icon: "bell.fill",
    label: "Push Notifications",
    subtitle: "Receive alerts on this device",
  },
  {
    key: "inApp" as const,
    icon: "square.grid.2x2.fill",
    label: "In-App Notifications",
    subtitle: "Show banners while using the app",
  },
  {
    key: "email" as const,
    icon: "envelope.fill",
    label: "Email Notifications",
    subtitle: "Receive updates via email",
  },
  {
    key: "sms" as const,
    icon: "phone.fill",
    label: "SMS Notifications",
    subtitle: "Receive text messages for urgent alerts",
  },
];

export default function NotificationsScreen() {
  const prefs = useNotificationsStore((s) => s.prefs);
  const setNotificationPref = useNotificationsStore(
    (s) => s.setNotificationPref,
  );

  return (
    <SettingsScreen config={CONFIG}>
      <SettingsSection title="Channels">
        {CHANNELS.map(({ key, icon, label, subtitle }) => (
          <SettingsRow
            key={key}
            icon={icon}
            label={label}
            subtitle={subtitle}
            switchValue={prefs[key]}
            onSwitchChange={(v) => setNotificationPref(key, v)}
          />
        ))}
      </SettingsSection>
    </SettingsScreen>
  );
}
