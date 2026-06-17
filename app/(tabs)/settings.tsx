import { View, StyleSheet } from "react-native";
import { ThemedText } from "@/components/ui/themed-text/themed-text";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";

const SETTINGS_CONFIG: ScreenLayoutConfig = {
  module: "settings",
  title: "Settings",
  headerBackgroundColor: { light: "#6b7280", dark: "#111827" },
  tabs: [
    { id: "profile",       label: "Profile"       },
    { id: "notifications", label: "Notifications" },
    { id: "security",      label: "Security"      },
    { id: "about",         label: "About"         },
  ],
};

export default function SettingsScreen() {
  return (
    <ScreenLayout config={SETTINGS_CONFIG}>
      <View style={styles.placeholder}>
        <ThemedText type="subtitle">User Preferences</ThemedText>
        <ThemedText type="default" style={styles.sub}>
          Account, security, and notification settings will appear here.
        </ThemedText>
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  placeholder: { gap: 6, paddingTop: 8 },
  sub: { color: "#6b7280" },
});
