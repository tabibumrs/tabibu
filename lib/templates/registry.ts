import type { TemplateDefinition } from "@/types/templates";

/**
 * Structurally identical to lib/forms/registry.ts on purpose — a future
 * author shouldn't have to learn two different registry patterns. Empty
 * for now: no backend hospital-template system exists yet (modules/forms/
 * on the backend is still dead schema), so there's nothing real to
 * register. See components/templates/template-renderer.tsx for the other
 * half of this scaffold.
 */
const registry = new Map<string, TemplateDefinition>();

export function registerTemplate(definition: TemplateDefinition): void {
  registry.set(definition.id, definition);
}

export function getTemplate(id: string): TemplateDefinition | undefined {
  return registry.get(id);
}
