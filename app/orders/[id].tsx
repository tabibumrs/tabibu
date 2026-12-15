import { useEffect, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import {
  ScreenLayout,
  ScreenLayoutContent,
  type ScreenLayoutConfig,
} from "@/components/screens/screen-layout";
import { DataInfoCard, type DataRowConfig } from "@/components/ui/data";
import { NotFound } from "@/components/shared/not-found";
import { useOrdersStore } from "@/store/orders-store";
import type { Order, DrugOrder } from "@/types/orders";
import { withSheetHost } from "@/components/sheets/with-sheet-host";

const NOT_FOUND_CONFIG: ScreenLayoutConfig = {
  module: "orders",
  title: "Order",
  showBack: true,
  ignoreSidebarInset: true,
};

const orderDetailsConfig: DataRowConfig<Order> = {
  patient_id: { label: "Patient" },
  encounter_id: { label: "Encounter" },
  department_id: { label: "Department" },
  care_setting: { label: "Care setting", type: "badge" },
  priority: { label: "Priority", type: "badge" },
  status: { label: "Status", type: "status" },
  payment_status: { label: "Payment status", type: "badge" },
  order_number: { label: "Order #" },
  date_activated: { label: "Date ordered", type: "datetime" },
  date_fulfilled: { label: "Date fulfilled", type: "datetime" },
  instructions: { hidden: true }, // shown separately as the header/body description, not duplicated in the grid
  id: { hidden: true },
  orderable_id: { hidden: true },
  concept_id: { hidden: true },
  order_group_id: { hidden: true },
  orderer_staff_id: { hidden: true },
  unit_price: { hidden: true }, // shown in the header instead
  order_reason_concept_id: { hidden: true },
  fulfilling_encounter_id: { hidden: true },
  fulfilled_by: { hidden: true },
  scheduled_date: { hidden: true },
  date_stopped: { hidden: true },
  previous_order_id: { hidden: true },
  created_at: { hidden: true },
  voided: { hidden: true },
  voided_by: { hidden: true },
  date_voided: { hidden: true },
  void_reason: { hidden: true },
  drug_order: { hidden: true },
};

const drugDetailsConfig: DataRowConfig<DrugOrder> = {
  id: { hidden: true },
  drug_id: { label: "Drug" },
  drug_non_coded: { label: "Drug (free text)" },
  dose: { label: "Dose" },
  dose_unit_concept_id: { hidden: true },
  dose_route_concept_id: { hidden: true },
  frequency: { label: "Frequency" },
  duration: { label: "Duration (days)" },
  duration_units: { hidden: true },
  quantity: { label: "Quantity" },
  quantity_units: { hidden: true },
  num_refills: { label: "Refills" },
  as_needed: { label: "As needed (PRN)", type: "badge" },
  dosing_instructions: { label: "Dosing instructions" },
};

function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const getOrder = useOrdersStore((s) => s.getOrder);
  const [order, setOrder] = useState<Order | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!id) return;
    getOrder(Number(id)).then((res) => {
      if (res.ok) setOrder(res.data);
      else setNotFound(true);
    });
  }, [id, getOrder]);

  if (notFound) {
    return (
      <ScreenLayout config={NOT_FOUND_CONFIG}>
        <NotFound title="Order not found." />
      </ScreenLayout>
    );
  }

  const config: ScreenLayoutConfig = {
    module: "orders",
    title:
      order?.instructions ??
      order?.order_number ??
      (order ? `Order #${order.id}` : "Order"),
    subtitle:
      order?.unit_price != null
        ? `KES ${order.unit_price.toFixed(2)}`
        : undefined,
    showBack: true,
    ignoreSidebarInset: true,
  };

  return (
    <ScreenLayout config={config}>
      <ScreenLayoutContent>
        {order ? (
          <View className="gap-3 pt-2">
            <DataInfoCard
              title="Details"
              data={order}
              config={orderDetailsConfig}
            />
            {order.drug_order ? (
              <DataInfoCard
                title="Drug details"
                data={order.drug_order}
                config={drugDetailsConfig}
              />
            ) : null}
          </View>
        ) : null}
      </ScreenLayoutContent>
    </ScreenLayout>
  );
}

export default withSheetHost(OrderDetailScreen);
