import { View, StyleSheet } from "react-native";
import { ThemedText } from "@/components/ui/themed-text/themed-text";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";

const LABORATORY_CONFIG: ScreenLayoutConfig = {
  module: "laboratory",
  title: "Laboratory",
  action: { label: "Order Test", onPress: () => {} },
  topBarRight: {
    type: "both",
    placeholder: "Search tests…",
    onSearch: () => {},
  },
  summaryCards: [
    {
      id: "orders",
      title: "Test Orders",
      value: "156",
      subtitle: "Today",
      change: 12,
    },
    {
      id: "pending",
      title: "Pending",
      value: "48",
      subtitle: "Processing",
      change: -5,
    },
    {
      id: "resulted",
      title: "Resulted",
      value: "104",
      subtitle: "Ready",
      change: 18,
    },
    {
      id: "critical",
      title: "Critical Values",
      value: "2",
      subtitle: "Needs review",
      change: 1,
    },
  ],
  tabs: [
    { id: "pending", label: "Pending" },
    { id: "progress", label: "In Progress" },
    { id: "resulted", label: "Resulted" },
    { id: "stats", label: "Stats" },
  ],
};

export default function LaboratoryScreen() {
  return (
    <ScreenLayout config={LABORATORY_CONFIG}>
      <View style={styles.placeholder}>
        <ThemedText type="subtitle">Test Worklist</ThemedText>
        <ThemedText type="default" style={styles.sub}>
          Lab orders, sample tracking, and results will appear here.
        </ThemedText>
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  placeholder: { gap: 6, paddingTop: 8 },
  sub: { color: "#6b7280" },
});
