import { View, Text, StyleSheet } from "react-native";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/types/screen-layout";
import { useUIStore } from "@/store/ui-store";
import { useThemeColor } from "@/hooks/use-theme-color";
import { Switch } from "@/components/ui/switch/switch";

const CONFIG: ScreenLayoutConfig = {
  module: "settings",
  title: "Security",
  showBack: true,
};

export default function SecurityScreen() {
  const mutedFgColor = useThemeColor("muted-foreground");

  const encryptionEnabled = useUIStore((s) => s.encryptionEnabled);
  const diagnosticsEnabled = useUIStore((s) => s.diagnosticsEnabled);
  const crashReportsEnabled = useUIStore((s) => s.crashReportsEnabled);
  const setEncryptionEnabled = useUIStore((s) => s.setEncryptionEnabled);
  const setDiagnosticsEnabled = useUIStore((s) => s.setDiagnosticsEnabled);
  const setCrashReportsEnabled = useUIStore((s) => s.setCrashReportsEnabled);

  return (
    <ScreenLayout config={CONFIG}>
      {/* App Lock */}
      <View style={{ marginBottom: 24 }}>
        <Text style={[styles.sectionLabel, { color: mutedFgColor }]}>
          APP LOCK
        </Text>
        <View className="bg-card rounded-2xl overflow-hidden border border-border border-continuous">
          <View style={styles.row}>
            <Text
              className="flex-1 font-medium text-foreground"
              style={{ fontSize: 16 }}
            >
              Face ID / Biometrics
            </Text>
            <Switch value={false} disabled />
          </View>
        </View>
      </View>

      {/* Privacy */}
      <View style={{ marginBottom: 8 }}>
        <Text style={[styles.sectionLabel, { color: mutedFgColor }]}>
          PRIVACY
        </Text>
        <View className="bg-card rounded-2xl overflow-hidden border border-border border-continuous">
          <View style={styles.row}>
            <Text
              className="flex-1 font-medium text-foreground"
              style={{ fontSize: 16 }}
            >
              Encryption
            </Text>
            <Switch
              value={encryptionEnabled}
              onValueChange={setEncryptionEnabled}
            />
          </View>
          <View className="border-t border-border" style={{ marginLeft: 16 }} />
          <View style={styles.row}>
            <Text
              className="flex-1 font-medium text-foreground"
              style={{ fontSize: 16 }}
            >
              Send Diagnostics
            </Text>
            <Switch
              value={diagnosticsEnabled}
              onValueChange={setDiagnosticsEnabled}
            />
          </View>
          <View className="border-t border-border" style={{ marginLeft: 16 }} />
          <View style={styles.row}>
            <Text
              className="flex-1 font-medium text-foreground"
              style={{ fontSize: 16 }}
            >
              Crash Reports
            </Text>
            <Switch
              value={crashReportsEnabled}
              onValueChange={setCrashReportsEnabled}
            />
          </View>
        </View>
        <Text style={[styles.caption, { color: mutedFgColor }]}>
          Help improve Tabibu by automatically sending diagnostic and usage
          data.
        </Text>
      </View>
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
    paddingVertical: 12,
    gap: 12,
  },
  caption: { fontSize: 12, marginTop: 8, paddingHorizontal: 4, lineHeight: 18 },
});
