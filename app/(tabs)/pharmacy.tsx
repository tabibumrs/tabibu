import { useMemo, useState } from "react";
import { View, Text } from "react-native";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import {
  FilterPills,
  type FilterPillOption,
} from "@/components/ui/filter-pills";
import { Button } from "@/components/ui/button";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { OrderAccordion } from "@/components/clinic/order-accordion";
import { PatientPicker } from "@/components/clinic/patient-picker";
import { useClinicStore } from "@/store/clinic-store";

type PharmacyFilter = "ordered" | "in_progress" | "completed" | "cancelled";

export default function PharmacyScreen() {
  const [pickerOpen, setPickerOpen] = useState(false);

  const config: ScreenLayoutConfig = {
    module: "pharmacy",
    title: "Pharmacy",
    subtitle: "Dispensing queue",
    action: {
      label: "New Rx",
      icon: "pills",
      onPress: () => setPickerOpen(true),
    },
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
  const orders = useClinicStore((s) => s.orders);
  const patientById = useClinicStore((s) => s.patientById);
  const advanceOrder = useClinicStore((s) => s.advanceOrder);
  const rejectOrder = useClinicStore((s) => s.rejectOrder);
  const addOrder = useClinicStore((s) => s.addOrder);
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
    <View className="gap-4 pt-2">
      <View className="flex-row items-center justify-between gap-3">
        <FilterPills
          options={options}
          value={filter}
          onChange={(v) => setFilter(v as PharmacyFilter)}
        />
      </View>

      <View className="overflow-hidden rounded-2xl border border-border bg-card">
        {list.length === 0 ? (
          <View className="items-center px-4 py-10">
            <Text className="text-sm text-muted-foreground">
              Nothing in this view.
            </Text>
          </View>
        ) : (
          list.map((o) => (
            <OrderAccordion
              key={o.id}
              order={o}
              patient={patientById(o.patientId)}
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
  );
}
