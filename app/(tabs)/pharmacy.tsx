import { View, StyleSheet } from "react-native";
import { ThemedText } from "@/components/ui/themed-text/themed-text";
import {
  ScreenLayout,
  useScreenLayout,
} from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";

const PHARMACY_CONFIG: ScreenLayoutConfig = {
  module: "pharmacy",
  title: "Pharmacy",
  action: { label: "New Rx", onPress: () => {} },
  topBarRight: {
    type: "select",
    options: [
      { label: "All Wards", value: "all" },
      { label: "ICU", value: "icu" },
      { label: "Outpatient", value: "opd" },
      { label: "Emergency", value: "er" },
    ],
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

function PharmacyBody() {
  const { selectedOption } = useScreenLayout();
  return (
    <View style={styles.placeholder}>
      <ThemedText type="subtitle">Dispensing Queue</ThemedText>
      <ThemedText type="default" style={styles.sub}>
        Prescription fulfilment and stock management will appear here.
      </ThemedText>
      <ThemedText type="default" style={styles.sub}>
        Selected ward: {selectedOption || "—"}
      </ThemedText>
    </View>
  );
}

export default function PharmacyScreen() {
  return (
    <ScreenLayout config={PHARMACY_CONFIG}>
      <PharmacyBody />
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  placeholder: { gap: 6, paddingTop: 8 },
  sub: { color: "#6b7280" },
});
