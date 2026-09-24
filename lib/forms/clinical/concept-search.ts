import { useConceptsStore } from "@/store/concepts-store";
import type { SelectOption } from "@/components/ui/select";

/** OpenMRS's own condition/diagnosis class — the CIEL/OCL bundles seed a
 * "Diagnosis" concept class, which is what scopes a diagnosis-like search
 * to diagnosis concepts instead of the whole dictionary (drugs, procedures,
 * lab tests, …). Resolved to an id once and cached by
 * useConceptsStore.resolveConceptClassId — every keystroke reuses it.
 * Shared by record-condition.tsx's Condition field and
 * record-diagnosis-diagnosis-step.tsx's Diagnosis field — the same concept
 * space, just captured under two different clinical data shapes. */
export const DIAGNOSIS_CONCEPT_CLASS_NAME = "Diagnosis";

/** Dictionary-wide live search, optionally scoped to one concept class —
 * the onSearch backing any async-select field sourced from the concept
 * dictionary. Passing no className searches unscoped (e.g. Category, which
 * has no dedicated concept class the way Condition/Diagnosis does). */
export async function searchConcepts(
  query: string,
  className?: string,
): Promise<SelectOption[]> {
  const store = useConceptsStore.getState();
  let classId: number | null = null;
  if (className) {
    const classRes = await store.resolveConceptClassId(className);
    classId = classRes.ok ? classRes.data : null;
  }

  const res = await store.listConcepts({
    query,
    ...(classId ? { class_id: classId } : {}),
    per_page: 20,
  });
  if (!res.ok) return [];
  return res.data.data.map((c) => ({ value: c.uuid, label: c.name }));
}
