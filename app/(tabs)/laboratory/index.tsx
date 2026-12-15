import { useMemo } from "react";
import { OrdersWorklist } from "@/components/orders/orders-worklist";
import { useWorklistCounts, worklistCards } from "@/components/orders/worklist-cards";
import { useReferenceStore } from "@/store/reference-store";

/**
 * Laboratory — the lab's worklist: orders routed to the laboratory
 * department(s), by status. Start a test, complete it, cancel it; a row
 * opens the order. Shares OrdersWorklist with Orders and Pharmacy.
 */
export default function LaboratoryScreen() {
  const departments = useReferenceStore((s) => s.departments);
  const lab = departments.find(
    (d) => !d.retired && (/lab/i.test(d.name) || /lab/i.test(d.department_group)),
  );
  const base = useMemo(() => (lab ? { department_id: String(lab.id) } : undefined), [lab]);
  useWorklistCounts(base);
  const cards = useMemo(() => worklistCards(base), [base]);
  return (
    <OrdersWorklist
      key={lab?.id ?? "none"}
      module="laboratory"
      title="Laboratory"
      subtitle={lab ? `${lab.name} worklist` : "Test worklist"}
      basePreset={base}
      summaryCards={cards}
      emptyTitle="No lab orders"
      emptyDescription="Tests ordered for this department will appear here."
    />
  );
}
