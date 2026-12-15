import { sheets } from "@/lib/sheets/runtime";

/** Open a bill in the global sheet from anywhere — the billing list, a
 * patient's billing tab — without navigating. The page itself is
 * components/sheets/pages/bill-page.tsx. */
export const billSheet = {
  open(billId: number | string) {
    sheets.open("billing.bill", { billId: String(billId) });
  },
};
