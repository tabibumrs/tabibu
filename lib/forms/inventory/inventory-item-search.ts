import { useInventoryStore } from "@/store/inventory-store";
import type { SelectOption } from "@/components/ui/select";

/** The onSearch backing create-orderable's optional equipment/service link —
 * same shape as drug-search.ts, backed by listInventoryItems with no
 * category filter (an orderable can link to any category, not just
 * equipment). */
export async function searchInventoryItems(query: string): Promise<SelectOption[]> {
  const res = await useInventoryStore.getState().fetchInventoryItems({
    query,
    per_page: 20,
  });
  if (!res.ok) return [];
  return res.data.data.map((i) => ({
    value: i.id,
    label: `${i.item_name} (${i.item_code})`,
  }));
}
