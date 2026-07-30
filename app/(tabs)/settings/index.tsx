import { View, Text } from "react-native";
import { router } from "expo-router";
import { SettingsScreen, SettingsSection, SettingsRow } from "@/components/settings";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Avatar } from "@/components/ui/avatar";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { useSessionStore } from "@/store/session-store";
import { useThemeColor } from "@/hooks/use-theme-color";

const CONFIG: ScreenLayoutConfig = {
  module: "settings",
  title: "Settings",
};

export default function SettingsScreenHome() {
  const primaryColor = useThemeColor("primary");
  const mutedFgColor = useThemeColor("muted-foreground");
  const profiles = useSessionStore((s) => s.profiles);
  const activeProfileId = useSessionStore((s) => s.activeProfileId);
  const profile = profiles.find((p) => p.id === activeProfileId);
  const given = profile?.person.given_name;
  const family = profile?.person.family_name;
  const installLabel = profile?.installLabel;
  const fullName =
    [given, family].filter(Boolean).join(" ") || profile?.user.username || "—";

  return (
    <SettingsScreen config={CONFIG}>
      {/* Profile card */}
      <View className="mb-7 overflow-hidden rounded-2xl border border-border bg-card border-continuous">
        <HapticPressable
          onPress={() => router.push("/settings/account")}
          className="flex-row items-center gap-3 px-4 py-3 active:opacity-60"
        >
          <Avatar given={given} family={family} size={44} />
          <View className="min-w-0 flex-1">
            <Text className="font-semibold text-foreground" numberOfLines={1}>
              {fullName}
            </Text>
            {installLabel ? (
              <Text className="text-sm text-muted-foreground" numberOfLines={1}>
                {installLabel}
              </Text>
            ) : null}
          </View>
          <IconSymbol name="chevron.right" size={16} color={mutedFgColor} />
        </HapticPressable>
        <View className="border-t border-border" />
        <HapticPressable
          onPress={() => router.push("/add-profile")}
          className="flex-row items-center justify-center gap-1.5 py-3 active:opacity-60"
        >
          <IconSymbol name="plus" size={14} color={primaryColor} />
          <Text style={{ color: primaryColor, fontSize: 15, fontWeight: "500" }}>
            Add Account
          </Text>
        </HapticPressable>
      </View>

      <SettingsSection title="Preferences">
        <SettingsRow
          icon="gearshape.fill"
          label="General"
          href="/settings/general"
        />
        <SettingsRow
          icon="bell.fill"
          label="Notifications"
          href="/settings/notifications"
        />
        <SettingsRow
          icon="paintbrush.fill"
          label="Appearance"
          href="/settings/appearance"
        />
        <SettingsRow
          icon="shield.fill"
          label="Security"
          href="/settings/security"
        />
      </SettingsSection>
    </SettingsScreen>
  );
}
