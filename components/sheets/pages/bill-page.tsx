import { View } from "react-native";
import { BillView, billBalance, useBill } from "@/components/billing/bill-view";
import { Skeleton } from "@/components/ui/skeleton";
import { forms } from "@/lib/forms/runtime";
import { nav } from "@/lib/navigation";
import { registerSheet, type SheetPageProps } from "@/lib/sheets/registry";
import { useSheetChrome } from "../sheet-context";

/**
 * A bill in the global sheet — the billing list's tap target, and anywhere
 * else a bill is a quick read. "Record payment" is pushed inside the sheet
 * (Back returns to this bill, refreshed); the patient in the hero pushes
 * their screen over everything, and Back lands on this sheet again.
 */
function BillSheetPage({ params }: SheetPageProps<{ billId?: string }>) {
  const billId = params.billId ? Number(params.billId) : null;
  const { bill, patient, reload } = useBill(billId);

  const balance = bill ? billBalance(bill) : 0;
  const payable = !!bill && !bill.voided && balance > 0;

  useSheetChrome({
    actions: payable
      ? [
          {
            key: "pay",
            label: "Record payment",
            icon: "creditcard",
            primary: true,
            onPress: () =>
              forms.open("billing.record-payment", {
                billId: String(bill!.id),
                amountDue: String(balance),
              }),
          },
        ]
      : undefined,
    menu: [
      {
        key: "page",
        label: "Open full page",
        icon: "arrow.up.left.and.arrow.down.right",
        disabled: !bill,
        onSelect: () => bill && nav.bill(bill.id),
      },
      {
        key: "refresh",
        label: "Refresh",
        icon: "arrow.clockwise",
        onSelect: () => void reload(),
      },
    ],
  });

  return (
    <View className="px-4 pb-6">
      {bill ? (
        <BillView
          bill={bill}
          patient={patient}
          onPatientPress={() => nav.patient(bill.patient_id)}
        />
      ) : (
        <View className="items-center gap-3 pt-4">
          <Skeleton className="h-18 w-18 rounded-full" />
          <Skeleton className="h-4 w-36 rounded-full" />
          <Skeleton className="h-12 w-56 rounded-2xl" />
          <Skeleton className="h-4 w-28 rounded-full" />
          <Skeleton className="mt-6 h-40 w-full rounded-3xl" />
        </View>
      )}
    </View>
  );
}

registerSheet({ id: "billing.bill", Page: BillSheetPage });
