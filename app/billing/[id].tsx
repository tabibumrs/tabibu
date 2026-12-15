import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import {
  ScreenLayout,
  ScreenLayoutContent,
  type ScreenLayoutConfig,
} from "@/components/screens/screen-layout";
import { BillView, billBalance, useBill } from "@/components/billing/bill-view";
import { NotFound } from "@/components/shared/not-found";
import { forms } from "@/lib/forms/runtime";
import { nav } from "@/lib/navigation";
import { withSheetHost } from "@/components/sheets/with-sheet-host";

const NOT_FOUND_CONFIG: ScreenLayoutConfig = {
  module: "billing",
  title: "Bill",
  showBack: true,
  ignoreSidebarInset: true,
};

/** A bill as a full screen — the deep link and the sheet's "Open full
 * page". Same BillView as the bill's sheet page; the bill number is in the
 * rows, so the top bar stays untitled. */
function BillDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { bill, patient, notFound } = useBill(id ? Number(id) : null);

  if (notFound) {
    return (
      <ScreenLayout config={NOT_FOUND_CONFIG}>
        <NotFound title="Bill not found." />
      </ScreenLayout>
    );
  }

  const payable = !!bill && !bill.voided && billBalance(bill) > 0;
  const config: ScreenLayoutConfig = {
    module: "billing",
    title: "",
    showBack: true,
    ignoreSidebarInset: true,
    actions: payable
      ? [
          {
            label: "Record payment",
            icon: "creditcard",
            onPress: () =>
              forms.open("billing.record-payment", {
                billId: String(bill!.id),
                amountDue: String(billBalance(bill!)),
              }),
          },
        ]
      : [],
  };

  return (
    <ScreenLayout config={config}>
      <ScreenLayoutContent>
        {bill ? (
          <View className="w-full self-center pt-2" style={{ maxWidth: 560 }}>
            <BillView
              bill={bill}
              patient={patient}
              onPatientPress={() => nav.patient(bill.patient_id)}
            />
          </View>
        ) : null}
      </ScreenLayoutContent>
    </ScreenLayout>
  );
}

export default withSheetHost(BillDetailScreen);
