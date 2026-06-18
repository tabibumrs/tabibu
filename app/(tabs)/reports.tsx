import { View, StyleSheet } from "react-native";
import { ThemedText } from "@/components/ui/themed-text/themed-text";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";

const REPORTS_CONFIG: ScreenLayoutConfig = {
  module: "reports",
  title: "Reports",
  topBarRight: { type: "calendar" },
  summaryCards: [
    {
      id: "total",
      title: "Total Reports",
      value: "340",
      subtitle: "All time",
      change: 0,
    },
    {
      id: "monthly",
      title: "This Month",
      value: "62",
      subtitle: "Generated",
      change: 8,
    },
    {
      id: "weekly",
      title: "This Week",
      value: "17",
      subtitle: "Generated",
      change: -3,
    },
    {
      id: "review",
      title: "Pending Review",
      value: "9",
      subtitle: "Awaiting sign",
      change: 2,
    },
  ],
  tabs: [
    { id: "overview", label: "Overview" },
    { id: "clinical", label: "Clinical" },
    { id: "financial", label: "Financial" },
    { id: "custom", label: "Custom" },
  ],
};

export default function ReportsScreen() {
  return (
    <ScreenLayout config={REPORTS_CONFIG}>
      <View style={styles.placeholder}>
        <ThemedText type="subtitle">Analytics & Reports</ThemedText>
        <ThemedText type="default" style={styles.sub}>
          Charts, exports, and summaries will appear here.
        </ThemedText>
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  placeholder: { gap: 6, paddingTop: 8 },
  sub: { color: "#6b7280" },
});
