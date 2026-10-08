import { useInventoryStore } from "@/store/inventory-store";
import type { SelectOption } from "@/components/ui/select";

/** The onSearch backing the create-order form's drug async-select — the
 * same GET /inventory/drugs lookup a future pharmacy department screen's own
 * drug search will use, built once here. Moved here from
 * lib/forms/orders/drug-search.ts alongside the backend's own
 * catalog-ownership move. */
export async function searchDrugs(query: string): Promise<SelectOption[]> {
  const res = await useInventoryStore.getState().listDrugs({
    query,
    is_active: true,
    per_page: 20,
  });
  if (!res.ok) return [];
  return res.data.data.map((d) => ({ value: d.id, label: d.generic_name }));
}
