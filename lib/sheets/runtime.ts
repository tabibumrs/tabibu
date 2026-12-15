import { focusedSheetHost, useUIStore, type SheetParams } from "@/store/ui-store";

/**
 * Open a sheet page from anywhere — a list row, a screen action, a toast.
 * It opens in the global sheet of the screen the user is looking at (each
 * screen context mounts a SheetHost), replacing whatever that sheet showed.
 * Inside a page, move with `useSheet()` instead (push/back/close/navigate).
 *
 * @example sheets.open("billing.bill", { billId: "42" })
 */
export const sheets = {
  open(id: string, params: SheetParams = {}) {
    const host = focusedSheetHost();
    if (!host) return;
    useUIStore.getState().openSheet(host, id, params);
  },
  /** Push onto the focused sheet if one is open, else open it. */
  push(id: string, params: SheetParams = {}) {
    const host = focusedSheetHost();
    if (!host) return;
    const store = useUIStore.getState();
    if ((store.sheetStacks[host]?.length ?? 0) > 0) store.pushSheet(host, id, params);
    else store.openSheet(host, id, params);
  },
  close() {
    const host = focusedSheetHost();
    if (host) useUIStore.getState().clearSheet(host);
  },
};
