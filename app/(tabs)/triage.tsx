import { View, StyleSheet } from "react-native";
import { ThemedText } from "@/components/ui/themed-text/themed-text";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";

const TRIAGE_CONFIG: ScreenLayoutConfig = {
  module: "triage",
  title: "Triage",
  action: { label: "New Case", onPress: () => {} },
  topBarRight: {
    type: "both",
    placeholder: "Search cases…",
    onSearch: () => {},
  },
  summaryCards: [
    {
      id: "active",
      title: "Active Cases",
      value: "18",
      subtitle: "Right now",
      change: 5,
    },
    {
      id: "critical",
      title: "Critical",
      value: "3",
      subtitle: "Immediate",
      change: 1,
    },
    {
      id: "awaiting",
      title: "Awaiting",
      value: "11",
      subtitle: "In queue",
      change: -2,
    },
    {
      id: "avgwait",
      title: "Avg Wait",
      value: "24m",
      subtitle: "Today",
      change: 0,
    },
  ],
  tabs: [
    { id: "all", label: "All" },
    { id: "critical", label: "Critical" },
    { id: "moderate", label: "Moderate" },
    { id: "mild", label: "Mild" },
  ],
};

export default function TriageScreen() {
  return (
    <ScreenLayout config={TRIAGE_CONFIG}>
      <View style={styles.placeholder}>
        <ThemedText type="subtitle">Triage Queue</ThemedText>
        <ThemedText type="default" style={styles.sub}>
          Live patient intake will appear here.
        </ThemedText>
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  placeholder: { gap: 6, paddingTop: 8 },
  sub: { color: "#6b7280" },
});
