import { View, Text } from "react-native";
import {
  ScreenLayoutTabs,
  ScreenTabs,
  ScreenLayoutScrollView,
} from "@/components/screens/screen-layout-tabs";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";

const CONFIG: ScreenLayoutConfig = {
  module: "inventory",
  title: "Inventory",
  subtitle: "Stock levels and supplies",
  tabs: [
    { id: "drugs", label: "Drugs" },
    { id: "supplies", label: "Supplies" },
    { id: "equipment", label: "Equipment" },
  ],
};

export default function InventoryScreen() {
  return (
    <ScreenLayoutTabs config={CONFIG}>
      <ScreenTabs.Tab name="drugs">
        <Placeholder label="Drugs" description="Drug stock levels and reorder alerts will appear here." />
      </ScreenTabs.Tab>
      <ScreenTabs.Tab name="supplies">
        <Placeholder label="Supplies" description="Medical supplies and consumables inventory." />
      </ScreenTabs.Tab>
      <ScreenTabs.Tab name="equipment">
        <Placeholder label="Equipment" description="Equipment register and maintenance tracking." />
      </ScreenTabs.Tab>
    </ScreenLayoutTabs>
  );
}

function Placeholder({ label, description }: { label: string; description: string }) {
  return (
    <ScreenLayoutScrollView>
      <View className="items-center rounded-2xl border border-border bg-card px-4 py-12 mt-2 border-continuous">
        <Text className="text-sm font-medium text-foreground">{label}</Text>
        <Text className="mt-1 text-sm text-center text-muted-foreground">{description}</Text>
      </View>
    </ScreenLayoutScrollView>
  );
}
