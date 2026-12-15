import { useMemo } from "react";
import { OrdersWorklist } from "@/components/orders/orders-worklist";
import { useWorklistCounts, worklistCards } from "@/components/orders/worklist-cards";

const BASE = { has_drug_order: "true" };

/**
 * Pharmacy — the dispensing worklist: every drug order, by status. Start
 * preparing, complete (dispensed), cancel; a row opens the order with its
 * dose and route. Shares OrdersWorklist with Orders and Laboratory.
 */
export default function PharmacyScreen() {
  useWorklistCounts(BASE);
  const cards = useMemo(() => worklistCards(BASE), []);
  return (
    <OrdersWorklist
      module="pharmacy"
      title="Pharmacy"
      subtitle="Prescriptions to dispense"
      basePreset={BASE}
      summaryCards={cards}
      emptyTitle="No prescriptions"
      emptyDescription="Drug orders will appear here to dispense."
    />
  );
}
