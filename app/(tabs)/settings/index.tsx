import { View, Text, Pressable, StyleSheet } from "react-native";
import { router } from "expo-router";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Avatar } from "@/components/ui/avatar";
import { useSessionStore } from "@/store/session-store";
import { useThemeColor } from "@/hooks/use-theme-color";

const CONFIG: ScreenLayoutConfig = {
  module: "settings",
  title: "Settings",
};

interface SettingsItem {
  key: string;
  label: string;
  href: string;
}

const SECTIONS: { title: string; data: SettingsItem[] }[] = [
  {
    title: "Preferences",
    data: [
      { key: "general", label: "General", href: "/settings/general" },
      {
        key: "notifications",
        label: "Notifications",
        href: "/settings/notifications",
      },
      { key: "appearance", label: "Appearance", href: "/settings/appearance" },
      { key: "security", label: "Security", href: "/settings/security" },
    ],
  },
];

export default function SettingsScreen() {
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
    <ScreenLayout config={CONFIG}>
      {/* Profile card */}
      <View className="bg-card rounded-2xl overflow-hidden border border-border mb-6 border-continuous">
        <Pressable
          onPress={() => router.push("/settings/account")}
          style={styles.profileRow}
          className="active:opacity-70"
        >
          <Avatar given={given} family={family} size={44} />
          <View style={{ flex: 1 }}>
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
        </Pressable>
        <View className="border-t border-border" />
        <Pressable
          style={styles.addAccountRow}
          className="active:opacity-70"
          onPress={() => router.push("/add-profile")}
        >
          <IconSymbol name="plus" size={14} color={primaryColor} />
          <Text style={{ color: primaryColor, fontSize: 15 }}>Add Account</Text>
        </Pressable>
      </View>

      {/* Settings sections */}
      {SECTIONS.map((section) => (
        <View key={section.title} style={{ marginBottom: 24 }}>
          <Text style={[styles.sectionLabel, { color: mutedFgColor }]}>
            {section.title.toUpperCase()}
          </Text>
          <View className="bg-card rounded-2xl overflow-hidden border border-border border-continuous">
            {section.data.map((item, index) => (
              <View key={item.key}>
                <Pressable
                  onPress={() => router.push(item.href as any)}
                  style={styles.row}
                  className="active:opacity-70"
                >
                  <Text
                    className="flex-1 font-medium text-foreground"
                    style={{ fontSize: 16 }}
                  >
                    {item.label}
                  </Text>
                  <IconSymbol
                    name="chevron.right"
                    size={16}
                    color={mutedFgColor}
                  />
                </Pressable>
                {index < section.data.length - 1 && (
                  <View
                    className="border-t border-border"
                    style={{ marginLeft: 16 }}
                  />
                )}
              </View>
            ))}
          </View>
        </View>
      ))}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  addAccountRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
  },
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
  },
});
