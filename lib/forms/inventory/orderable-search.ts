import { useInventoryStore } from "@/store/inventory-store";
import type { SelectOption } from "@/components/ui/select";

/** The onSearch backing the create-order form's service-catalog
 * async-select — mirrors lib/forms/clinical/concept-search.ts's
 * searchConcepts shape. Labeled by `code` since Orderable carries no
 * resolved concept/service name client-side. Moved here from
 * lib/forms/orders/orderable-search.ts alongside the backend's own
 * catalog-ownership move. */
export async function searchOrderables(query: string): Promise<SelectOption[]> {
  const res = await useInventoryStore.getState().listOrderables({
    query,
    is_active: true,
    per_page: 20,
  });
  if (!res.ok) return [];
  return res.data.data.map((o) => ({ value: String(o.id), label: o.code }));
}
