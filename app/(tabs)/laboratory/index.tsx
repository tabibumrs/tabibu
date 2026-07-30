import { useMemo, useState } from "react";
import { View, Text } from "react-native";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import {
  FilterPills,
  type FilterPillOption,
} from "@/components/ui/filter-pills";
import { OrderAccordion } from "@/components/orders/order-accordion";
import { PatientPicker } from "@/components/patients/patient-picker";
import { useOrdersStore, type OrderStatus } from "@/store/orders-store";
import { usePatientsStore } from "@/store/patients-store";

type LabFilter = "ordered" | "in_progress" | "cancelled" | "completed";

export default function LaboratoryScreen() {
  const [pickerOpen, setPickerOpen] = useState(false);

  const config: ScreenLayoutConfig = {
    module: "laboratory",
    title: "Laboratory",
    subtitle: "Test worklist",
    actions: [
      {
        label: "Order test",
        icon: "testtube.2",
        onPress: () => setPickerOpen(true),
      },
    ],
  };

  return (
    <ScreenLayout config={config}>
      <Body pickerOpen={pickerOpen} setPickerOpen={setPickerOpen} />
    </ScreenLayout>
  );
}

function Body({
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
  const [filter, setFilter] = useState<LabFilter>("ordered");

  const labOrders = useMemo(
    () => orders.filter((o) => o.kind === "lab" || o.kind === "imaging"),
    [orders],
  );

  const counts = useMemo(
    () => ({
      ordered: labOrders.filter((o) => o.status === "ordered").length,
      in_progress: labOrders.filter((o) => o.status === "in_progress").length,
      cancelled: labOrders.filter((o) => o.status === "cancelled").length,
      completed: labOrders.filter((o) => o.status === "completed").length,
    }),
    [labOrders],
  );

  const options: FilterPillOption[] = [
    { label: "Ordered", value: "ordered", count: counts.ordered },
    { label: "In Progress", value: "in_progress", count: counts.in_progress },
    { label: "Rejected", value: "cancelled", count: counts.cancelled },
    { label: "Completed", value: "completed", count: counts.completed },
  ];

  const list = useMemo(
    () =>
      labOrders
        .filter((o) => o.status === (filter as OrderStatus))
        .sort((a, b) => a.createdAt - b.createdAt),
    [labOrders, filter],
  );

  return (
    <View className="gap-4 pt-2">
      <View className="flex-row items-center justify-between gap-3">
        <FilterPills
          options={options}
          value={filter}
          onChange={(v) => setFilter(v as LabFilter)}
        />
      </View>

      <View className="overflow-hidden rounded-2xl border border-border bg-card border-continuous">
        {list.length === 0 ? (
          <View className="items-center px-4 py-10">
            <Text className="text-sm text-muted-foreground">
              No tests in this view.
            </Text>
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
          addOrder(patientId, "lab", "Complete blood count")
        }
      />
    </View>
  );
}
