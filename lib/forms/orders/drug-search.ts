import { useOrdersStore } from "@/store/orders-store";
import type { SelectOption } from "@/components/ui/select";

/** The onSearch backing the create-order form's drug async-select — the
 * same GET /orders/drugs lookup a future pharmacy department screen's own
 * drug search will use, built once here. */
export async function searchDrugs(query: string): Promise<SelectOption[]> {
  const res = await useOrdersStore.getState().listDrugs({
    query,
    is_active: true,
    per_page: 20,
  });
  if (!res.ok) return [];
  return res.data.data.map((d) => ({ value: d.id, label: d.generic_name }));
}
