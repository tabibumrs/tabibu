import { usePatientsStore } from "@/store/patients-store";
import { listName } from "@/lib/format";
import type { SelectOption } from "@/components/ui/select";

/** The onSearch backing the generate-bill form's patient async-select —
 * same shape as lib/forms/clinical/concept-search.ts's searchConcepts. */
export async function searchPatients(query: string): Promise<SelectOption[]> {
  const res = await usePatientsStore.getState().fetchPatients({ query, per_page: 20 });
  if (!res.ok) return [];
  return res.data.data.map((p) => ({
    value: p.id,
    label: listName(p.person.given_name, p.person.family_name),
  }));
}
