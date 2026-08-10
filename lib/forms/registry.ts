import type { FormDefinition, FormDraft } from "@/types/forms";

/** Module-scoped — a form registers itself by calling `registerForm(...)`
 * in its own file; adding a new form means adding one file, never touching
 * this one. */
const registry = new Map<string, FormDefinition>();

// A bare `registerForm(definition: FormDefinition)` breaks the moment
// anyone registers a concretely-typed definition — function parameters
// are contravariant, so FormDefinition<SomeConcreteDraft> isn't
// structurally assignable to FormDefinition<FormDraft>. This generic
// overload + internal cast is the fix.
export function registerForm<T extends FormDraft>(
  definition: FormDefinition<T>,
): void {
  registry.set(definition.id, definition as unknown as FormDefinition);
}

export function getForm(id: string): FormDefinition | undefined {
  return registry.get(id);
}
