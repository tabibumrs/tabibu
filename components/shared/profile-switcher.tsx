import React from "react";
import { Text, View } from "react-native";
import { Avatar } from "@/components/ui/avatar";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { profileSheet } from "@/components/auth/profile-sheet";
import { useBreakpoint } from "@/hooks/use-breakpoint";
import { useThemeColor } from "@/hooks/use-theme-color";
import { ACTION_BTN_SIZE } from "@/components/screens/screen-layout/constants";
import { useSessionStore } from "@/store/session-store";

/**
 * The signed-in profile, in the top bar (ScreenLayoutConfig.headerAccessory)
 * — tap to switch profiles without a trip to Settings. Wide: a glass pill
 * with avatar, name and installation; phone: just the avatar. Opens the
 * global profile sheet (components/auth/profile-sheet.tsx) — the same one
 * Settings and the login screen use.
 */
export function ProfileSwitcher() {
  const { md } = useBreakpoint();
  const muted = useThemeColor("muted-foreground");
  const profile = useSessionStore((s) =>
    s.profiles.find((p) => p.id === s.activeProfileId),
  );

  const given = profile?.person?.given_name;
  const family = profile?.person?.family_name;
  const name = [given, family].filter(Boolean).join(" ") || profile?.user.username;

  return (
    <HapticPressable
        glass
        interactive
        radius={ACTION_BTN_SIZE / 2}
        onPress={() => profileSheet.open()}
        accessibilityRole="button"
        accessibilityLabel={`Signed in as ${name ?? "unknown"}. Switch profile`}
        style={
          md
            ? {
                height: ACTION_BTN_SIZE,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                paddingLeft: 4,
                paddingRight: 14,
              }
            : {
                width: ACTION_BTN_SIZE,
                height: ACTION_BTN_SIZE,
                alignItems: "center",
                justifyContent: "center",
              }
        }
      >
        <Avatar given={given} family={family} photoUrl={profile?.person?.photo_url} size={36} variant="people" />
        {md ? (
          <>
            <View style={{ maxWidth: 160 }}>
              <Text className="text-sm font-semibold text-foreground" numberOfLines={1}>
                {name}
              </Text>
              <Text className="text-xs text-muted-foreground" numberOfLines={1}>
                {profile?.installLabel}
              </Text>
            </View>
            <IconSymbol name="chevron.down" size={12} color={muted} />
          </>
        ) : null}
    </HapticPressable>
  );
}
