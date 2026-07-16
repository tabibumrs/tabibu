import { View } from "react-native";
import { ThemedText } from "@/components/ui/themed-text/themed-text";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";

const CONFIG: ScreenLayoutConfig = {
  module: "billing",
  title: "Billing",
  subtitle: "Invoices and payments",
  summaryCards: [
    {
      id: "invoiced",
      title: "Invoiced",
      value: "—",
      subtitle: "This month",
      change: 0,
    },
    {
      id: "collected",
      title: "Collected",
      value: "—",
      subtitle: "This month",
      change: 0,
    },
    {
      id: "outstanding",
      title: "Outstanding",
      value: "—",
      subtitle: "Unpaid balance",
      change: 0,
    },
    {
      id: "waivers",
      title: "Waivers",
      value: "—",
      subtitle: "Applied",
      change: 0,
    },
  ],
  tabs: [
    { id: "invoices", label: "Invoices" },
    { id: "payments", label: "Payments" },
    { id: "waivers", label: "Waivers" },
  ],
};

export default function BillingScreen() {
  return (
    <ScreenLayout config={CONFIG}>
      <View className="gap-2 pt-2">
        <ThemedText type="subtitle">Billing & Payments</ThemedText>
        <ThemedText type="default" style={{ color: "#6b7280" }}>
          Invoices, receipts, and payment history will appear here.
        </ThemedText>
      </View>
    </ScreenLayout>
  );
}
