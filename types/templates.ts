export interface TemplateContext extends Record<string, string | undefined> {}

export interface TemplateDefinition<TData = unknown> {
  id: string;
  label: string;
  /** e.g. "prescription", "lab_report", "discharge_summary" — purely
   * descriptive until a real hospital-template backend exists. */
  resourceType: string;
  /** Stubbed until the backend template system exists — see
   * lib/templates/registry.ts's own doc comment. */
  resolve: (data: TData, context: TemplateContext) => Promise<unknown>;
}
