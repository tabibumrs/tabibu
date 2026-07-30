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

type OrderFilter = "ordered" | "in_progress" | "completed" | "cancelled";
type OrderKind = "all" | "lab" | "drug" | "imaging";

const CONFIG: ScreenLayoutConfig = {
  module: "orders",
  title: "Orders",
  subtitle: "All patient orders",
  tabs: [
    { id: "all", label: "All" },
    { id: "lab", label: "Lab" },
    { id: "drug", label: "Drug" },
    { id: "imaging", label: "Imaging" },
  ],
};

export default function OrdersScreen() {
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <ScreenLayoutTabs config={CONFIG}>
      <ScreenTabs.Tab name="all">
        <OrdersTab kind="all" pickerOpen={pickerOpen} setPickerOpen={setPickerOpen} />
      </ScreenTabs.Tab>
      <ScreenTabs.Tab name="lab">
        <OrdersTab kind="lab" pickerOpen={pickerOpen} setPickerOpen={setPickerOpen} />
      </ScreenTabs.Tab>
      <ScreenTabs.Tab name="drug">
        <OrdersTab kind="drug" pickerOpen={pickerOpen} setPickerOpen={setPickerOpen} />
      </ScreenTabs.Tab>
      <ScreenTabs.Tab name="imaging">
        <OrdersTab kind="imaging" pickerOpen={pickerOpen} setPickerOpen={setPickerOpen} />
      </ScreenTabs.Tab>
    </ScreenLayoutTabs>
  );
}

function OrdersTab({
  kind,
  pickerOpen,
  setPickerOpen,
}: {
  kind: OrderKind;
  pickerOpen: boolean;
  setPickerOpen: (v: boolean) => void;
}) {
  const orders = useOrdersStore((s) => s.orders);
  const patients = usePatientsStore((s) => s.patients);
  const advanceOrder = useOrdersStore((s) => s.advanceOrder);
  const rejectOrder = useOrdersStore((s) => s.rejectOrder);
  const addOrder = useOrdersStore((s) => s.addOrder);
  const [filter, setFilter] = useState<OrderFilter>("ordered");

  const kindFiltered = useMemo(
    () => (kind === "all" ? orders : orders.filter((o) => o.kind === kind)),
    [orders, kind],
  );

  const counts = useMemo(
    () => ({
      ordered: kindFiltered.filter((o) => o.status === "ordered").length,
      in_progress: kindFiltered.filter((o) => o.status === "in_progress").length,
      completed: kindFiltered.filter((o) => o.status === "completed").length,
      cancelled: kindFiltered.filter((o) => o.status === "cancelled").length,
    }),
    [kindFiltered],
  );

  const options: FilterPillOption[] = [
    { label: "Pending", value: "ordered", count: counts.ordered },
    { label: "In Progress", value: "in_progress", count: counts.in_progress },
    { label: "Completed", value: "completed", count: counts.completed },
    { label: "Cancelled", value: "cancelled", count: counts.cancelled },
  ];

  const list = useMemo(
    () =>
      kindFiltered
        .filter((o) => o.status === filter)
        .sort((a, b) => a.createdAt - b.createdAt),
    [kindFiltered, filter],
  );

  return (
    <ScreenLayoutScrollView>
      <View className="gap-4 pt-2">
        <FilterPills
          options={options}
          value={filter}
          onChange={(v) => setFilter(v as OrderFilter)}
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
          onSelect={(patientId) => addOrder(patientId, "drug", "New order")}
        />
      </View>
    </ScreenLayoutScrollView>
  );
}
