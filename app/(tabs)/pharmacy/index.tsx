import { useMemo, useState } from "react";
import { View, Text } from "react-native";
import {
  ScreenLayoutTabs,
  ScreenTabs,
  ScreenLayoutScrollView,
} from "@/components/screens/screen-layout-tabs";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import {
  FilterPills,
  type FilterPillOption,
} from "@/components/ui/filter-pills";
import { OrderAccordion } from "@/components/orders/order-accordion";
import { PatientPicker } from "@/components/patients/patient-picker";
import { useOrdersStore } from "@/store/orders-store";
import { usePatientsStore } from "@/store/patients-store";

type PharmacyFilter = "ordered" | "in_progress" | "completed" | "cancelled";

const CONFIG: ScreenLayoutConfig = {
  module: "pharmacy",
  title: "Pharmacy",
  subtitle: "Dispensing queue",
  actions: [
    {
      label: "New Rx",
      icon: "pills",
      onPress: () => {},
    },
  ],
  tabs: [
    { id: "queue", label: "Queue" },
    { id: "dispensed", label: "Dispensed" },
    { id: "returns", label: "Returns" },
  ],
};

export default function PharmacyScreen() {
  const [pickerOpen, setPickerOpen] = useState(false);

  const config = {
    ...CONFIG,
    actions: [{ ...CONFIG.actions![0], onPress: () => setPickerOpen(true) }],
  };

  return (
    <ScreenLayoutTabs config={config}>
      <ScreenTabs.Tab name="queue">
        <DispensingQueue pickerOpen={pickerOpen} setPickerOpen={setPickerOpen} />
      </ScreenTabs.Tab>
      <ScreenTabs.Tab name="dispensed">
        <ScreenLayoutScrollView>
          <View className="items-center rounded-2xl border border-border bg-card px-4 py-12 mt-2 border-continuous">
            <Text className="text-sm font-medium text-foreground">Dispensed orders</Text>
            <Text className="mt-1 text-sm text-muted-foreground">
              Completed dispensing history will appear here.
            </Text>
          </View>
        </ScreenLayoutScrollView>
      </ScreenTabs.Tab>
      <ScreenTabs.Tab name="returns">
        <ScreenLayoutScrollView>
          <View className="items-center rounded-2xl border border-border bg-card px-4 py-12 mt-2 border-continuous">
            <Text className="text-sm font-medium text-foreground">Returns</Text>
            <Text className="mt-1 text-sm text-muted-foreground">
              Drug return records will appear here.
            </Text>
          </View>
        </ScreenLayoutScrollView>
      </ScreenTabs.Tab>
    </ScreenLayoutTabs>
  );
}

function DispensingQueue({
  pickerOpen,
  setPickerOpen,
}: {
  pickerOpen: boolean;
  setPickerOpen: (v: boolean) => void;
}) {
  const orders = useOrdersStore((s) => s.orders);
  const patients = usePatientsStore((s) => s.patients);
  const advanceOrder = useOrdersStore((s) => s.advanceOrder);
  const rejectOrder = useOrdersStore((s) => s.rejectOrder);
  const addOrder = useOrdersStore((s) => s.addOrder);
  const [filter, setFilter] = useState<PharmacyFilter>("ordered");

  const drugOrders = useMemo(
    () => orders.filter((o) => o.kind === "drug"),
    [orders],
  );

  const counts = useMemo(
    () => ({
      ordered: drugOrders.filter((o) => o.status === "ordered").length,
      in_progress: drugOrders.filter((o) => o.status === "in_progress").length,
      completed: drugOrders.filter((o) => o.status === "completed").length,
      cancelled: drugOrders.filter((o) => o.status === "cancelled").length,
    }),
    [drugOrders],
  );

  const options: FilterPillOption[] = [
    { label: "Queued", value: "ordered", count: counts.ordered },
    { label: "In Progress", value: "in_progress", count: counts.in_progress },
    { label: "Dispensed", value: "completed", count: counts.completed },
    { label: "Rejected", value: "cancelled", count: counts.cancelled },
  ];

  const list = useMemo(
    () =>
      drugOrders
        .filter((o) => o.status === filter)
        .sort((a, b) => a.createdAt - b.createdAt),
    [drugOrders, filter],
  );

  return (
    <ScreenLayoutScrollView>
      <View className="gap-4 pt-2">
        <FilterPills
          options={options}
          value={filter}
          onChange={(v) => setFilter(v as PharmacyFilter)}
        />

        <View className="overflow-hidden rounded-2xl border border-border bg-card border-continuous">
          {list.length === 0 ? (
            <View className="items-center px-4 py-10">
              <Text className="text-sm text-muted-foreground">Nothing in this view.</Text>
            </View>
          ) : (
            list.map((o) => (
              <OrderAccordion
                key={o.id}
                order={o}
                patient={patients.find((p) => p.id === o.patientId)}
                onAdvance={() => advanceOrder(o.id)}
                onReject={() => rejectOrder(o.id)}
              />
            ))
          )}
        </View>

        <PatientPicker
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          onSelect={(patientId) =>
            addOrder(patientId, "drug", "Amoxicillin 500mg — 1 cap TDS")
          }
        />
      </View>
    </ScreenLayoutScrollView>
  );
}
