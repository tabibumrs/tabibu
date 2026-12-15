import { router } from "expo-router";
import { nav } from "@/lib/navigation";
import { sheets } from "@/lib/sheets/runtime";
import type { InboxItem } from "@/types/notifications";

/**
 * Where tapping a notification goes: the record it's about when the
 * notification names one (target_resource_type/id), else the module its
 * payload action points at. A notification about nothing in particular
 * just stays on the list.
 */
export function openNotification(n: InboxItem) {
  const id = n.targetResourceId ?? (n.payload.action?.params?.id as string | undefined);
  switch (n.targetResourceType) {
    case "patients":
      if (id) return nav.patient(id);
      break;
    case "bills":
      if (id) return nav.bill(id);
      break;
    case "orders":
      if (id) return nav.order(id);
      break;
    case "inventory_items":
      if (id) return nav.inventoryItem(id);
      break;
    case "appointments":
      if (id) return sheets.open("visits.appointment", { appointmentId: id });
      break;
  }
  const module = n.payload.action?.module;
  if (module) router.push(`/${module}` as never);
}
