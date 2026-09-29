import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { ScreenLayout } from "@/components/screens/screen-layout";
import type { ScreenLayoutConfig } from "@/components/screens/screen-layout";
import { ScreenLayoutScrollView } from "@/components/screens/screen-layout-tabs";
import { DataRow, DataInfoCard, type DataRowConfig } from "@/components/ui/data";
import { NotFound } from "@/components/shared/not-found";
import { useBillingStore } from "@/store/billing-store";
import type { BillWithItems, BillItem } from "@/types/billing";

const NOT_FOUND_CONFIG: ScreenLayoutConfig = { module: "billing", title: "Bill", showBack: true };

// Deliberately no "Recent activity"/"Payment method"/"Receipt history"/
// "Logs" section requiring transactions/payment_events fetches —
// bills.paid_amount/status already tell the settled-or-not story cheaply;
// on-demand event fetching is documented future work, not built this
// phase.
const billDetailsConfig: DataRowConfig<BillWithItems> = {
  patient_id: { label: "Patient" },
  visit_id: { label: "Visit" },
  status: { label: "Status", type: "status" },
  total_amount: { label: "Total", type: "currency" },
  paid_amount: { label: "Paid", type: "currency" },
  waived_amount: { label: "Waived", type: "currency" },
  notes: { label: "Notes" },
  created_at: { label: "Created", type: "datetime" },
  id: { hidden: true },
  bill_number: { hidden: true }, // shown in the header instead
  updated_at: { hidden: true },
  voided: { hidden: true },
  voided_by: { hidden: true },
  date_voided: { hidden: true },
  void_reason: { hidden: true },
  items: { hidden: true },
};

const billItemRowConfig: DataRowConfig<BillItem> = {
  id: { hidden: true },
  bill_id: { hidden: true },
  order_id: { hidden: true },
  description: { pinned: true, bold: true },
  quantity: { order: 1 },
  unit_price: { type: "currency", label: "Unit price", order: 2 },
  discount: { type: "currency", order: 3 },
  total: { type: "currency", order: 4 },
  voided: { hidden: true },
};

export default function BillDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const getBill = useBillingStore((s) => s.getBill);
  const [bill, setBill] = useState<BillWithItems | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!id) return;
    getBill(Number(id)).then((res) => {
      if (res.ok) setBill(res.data);
      else setNotFound(true);
    });
  }, [id, getBill]);

  if (notFound) {
    return (
      <ScreenLayout config={NOT_FOUND_CONFIG}>
        <NotFound title="Bill not found." />
      </ScreenLayout>
    );
  }

  const config: ScreenLayoutConfig = {
    module: "billing",
    title: bill?.bill_number ?? "Bill",
    subtitle: bill ? `KES ${bill.total_amount.toLocaleString()} — KES ${bill.paid_amount.toLocaleString()} paid` : undefined,
    showBack: true,
  };

  return (
    <ScreenLayout config={config}>
      <ScreenLayoutScrollView>
        {bill ? (
          <View className="gap-3 pt-2">
            {bill.items.length > 0 ? (
              <View className="gap-2 rounded-2xl bg-card p-5">
                <Text className="text-lg font-semibold text-foreground">Bill items</Text>
                <View className="gap-1">
                  {bill.items.map((item) => (
                    <DataRow<BillItem>
                      key={item.id}
                      id={String(item.id)}
                      data={item}
                      config={billItemRowConfig}
                    />
                  ))}
                </View>
              </View>
            ) : null}
            <DataInfoCard title="Details" data={bill} config={billDetailsConfig} />
          </View>
        ) : null}
      </ScreenLayoutScrollView>
    </ScreenLayout>
  );
}
