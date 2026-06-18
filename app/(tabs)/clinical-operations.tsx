import { View, StyleSheet } from "react-native";
import { ThemedText } from "@/components/ui/themed-text/themed-text";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";

const CLINICAL_OPS_CONFIG: ScreenLayoutConfig = {
  module: "clinical-operations",
  title: "Clinical Ops",
  action: { label: "Schedule", onPress: () => {} },
  topBarRight: { type: "calendar" },
  summaryCards: [
    {
      id: "today",
      title: "Today's Procedures",
      value: "14",
      subtitle: "Scheduled",
      change: 2,
    },
    {
      id: "progress",
      title: "In Progress",
      value: "3",
      subtitle: "Ongoing",
      change: 0,
    },
    {
      id: "completed",
      title: "Completed",
      value: "8",
      subtitle: "Today",
      change: 14,
    },
    {
      id: "upcoming",
      title: "Upcoming",
      value: "6",
      subtitle: "Next 2 hrs",
      change: -1,
    },
  ],
  tabs: [
    { id: "today", label: "Today" },
    { id: "week", label: "This Week" },
    { id: "or1", label: "OR 1" },
    { id: "or2", label: "OR 2" },
    { id: "recovery", label: "Recovery" },
  ],
};

export default function ClinicalOperationsScreen() {
  return (
    <ScreenLayout config={CLINICAL_OPS_CONFIG}>
      <View style={styles.placeholder}>
        <ThemedText type="subtitle">Procedure Schedule</ThemedText>
        <ThemedText type="default" style={styles.sub}>
          Operating room bookings and procedure timelines will appear here.
        </ThemedText>
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  placeholder: { gap: 6, paddingTop: 8 },
  sub: { color: "#6b7280" },
});
