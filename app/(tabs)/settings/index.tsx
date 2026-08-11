import { useRef } from "react";
import { View, Text } from "react-native";
import { router } from "expo-router";
import {
  SettingsScreen,
  SettingsSection,
  SettingsRow,
  SettingsProfileHeader,
} from "@/components/settings";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { BottomSheet, type BottomSheetMethods } from "@/components/ui/bottom-sheet";
import { ProfilePicker } from "@/components/auth/profile-picker";
import { useSessionStore } from "@/store/session-store";
import { useThemeColor } from "@/hooks/use-theme-color";
import type { Profile } from "@/types/admin";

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

  const pickerSheetRef = useRef<BottomSheetMethods>(null);

  const CONFIG: ScreenLayoutConfig = {
    module: "settings",
    title: "Settings",
    headerExtra: <SettingsProfileHeader given={given} family={family} />,
    headerExtraHeight: 110,
  };

  function handleAdd() {
    pickerSheetRef.current?.dismiss();
    router.push("/add-profile");
  }

  function handleNeedsReauth(reauthProfile: Profile) {
    pickerSheetRef.current?.dismiss();
    useSessionStore.getState().prefillFromProfile(reauthProfile);
    router.push("/auth/login" as any);
  }

  return (
    <SettingsScreen config={CONFIG}>
      {/* Profile name — tap to switch profiles. Deliberately not a bordered
       * settings-row card: floats directly under the header avatar, name +
       * chevron inline on one centered line, matching WhatsApp's own "You"
       * tab styling rather than a typical list row. */}
      <HapticPressable
        onPress={() => pickerSheetRef.current?.present()}
        className="mb-7 items-center gap-1 py-2 active:opacity-70"
      >
        <View className="flex-row items-center gap-1">
          <Text
            className="text-xl font-bold text-foreground"
            numberOfLines={1}
          >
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

      <BottomSheet ref={pickerSheetRef} snapPoints={["60%"]}>
        <View style={{ padding: 16 }}>
          <ProfilePicker
            context="settings"
            onAdd={handleAdd}
            onNeedsReauth={handleNeedsReauth}
          />
        </View>
      </BottomSheet>
    </SettingsScreen>
  );
}
