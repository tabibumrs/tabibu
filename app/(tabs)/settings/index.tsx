import { View, Text } from "react-native";
import {
  SettingsScreen,
  SettingsSection,
  SettingsRow,
  SettingsProfileHeader,
} from "@/components/settings";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { profileSheet } from "@/components/auth/profile-sheet";
import { useSessionStore } from "@/store/session-store";
import { useThemeColor } from "@/hooks/use-theme-color";

export default function SettingsScreenHome() {
  const mutedFgColor = useThemeColor("muted-foreground");
  const profiles = useSessionStore((s) => s.profiles);
  const activeProfileId = useSessionStore((s) => s.activeProfileId);
  const profile = profiles.find((p) => p.id === activeProfileId);
  const given = profile?.person.given_name;
  const family = profile?.person.family_name;
  const installLabel = profile?.installLabel;
  const fullName =
    [given, family].filter(Boolean).join(" ") || profile?.user.username || "—";

  const CONFIG: ScreenLayoutConfig = {
    module: "settings",
    title: "Settings",
    // iOS 26+ pilot — pairs with Appearance so the push between them morphs.
    nativeChrome: true,
    headerExtra: (
      <SettingsProfileHeader
        given={given}
        family={family}
        photoUrl={profile?.person.photo_url}
      />
    ),
    headerExtraHeight: 110,
  };

  return (
    <SettingsScreen config={CONFIG}>
      <HapticPressable
        onPress={() => profileSheet.open()}
        className="mb-7 items-center gap-1 py-2 active:opacity-70"
      >
        <View className="flex-row items-center gap-1">
          <Text className="text-xl font-bold text-foreground" numberOfLines={1}>
            {fullName}
          </Text>
          <IconSymbol name="chevron.down" size={18} color={mutedFgColor} />
        </View>
        {installLabel ? (
          <Text className="text-sm text-muted-foreground" numberOfLines={1}>
            {installLabel}
          </Text>
        ) : null}
      </HapticPressable>

      <SettingsSection title="Preferences">
        <SettingsRow
          icon="person.crop.circle.fill"
          label="Account"
          href="/settings/account"
        />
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
