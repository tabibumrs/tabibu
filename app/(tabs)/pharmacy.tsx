import { View, StyleSheet } from "react-native";
import { ThemedText } from "@/components/ui/themed-text/themed-text";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";

const PHARMACY_CONFIG: ScreenLayoutConfig = {
  module: "pharmacy",
  title: "Pharmacy",
  action: { label: "New Rx", onPress: () => {} },
  topBarRight: {
    type: "search",
    placeholder: "Search drugs or Rx…",
    onSearch: () => {},
  },
  summaryCards: [
    {
      id: "prescriptions",
      title: "Prescriptions",
      value: "93",
      subtitle: "Today",
      change: 7,
    },
    {
      id: "pending",
      title: "Pending",
      value: "21",
      subtitle: "Awaiting",
      change: 3,
    },
    {
      id: "dispensed",
      title: "Dispensed",
      value: "72",
      subtitle: "Today",
      change: 9,
    },
    {
      id: "lowstock",
      title: "Low Stock",
      value: "5",
      subtitle: "Items",
      change: -2,
    },
  ],
  tabs: [
    { id: "queue", label: "Queue" },
    { id: "dispensed", label: "Dispensed" },
    { id: "inventory", label: "Inventory" },
    { id: "orders", label: "Orders" },
  ],
};

export default function PharmacyScreen() {
  return (
    <ScreenLayout config={PHARMACY_CONFIG}>
      <View style={styles.placeholder}>
        <ThemedText type="subtitle">Dispensing Queue</ThemedText>
        <ThemedText type="default" style={styles.sub}>
          Prescription fulfilment and stock management will appear here.
        </ThemedText>
      </View>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  placeholder: { gap: 6, paddingTop: 8 },
  sub: { color: "#6b7280" },
});
