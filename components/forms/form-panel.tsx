import type { ReactElement, ReactNode } from "react";
import type { FormContext, FormDefinition } from "@/types/forms";

interface FormPanelProps {
  definition: FormDefinition;
  context: FormContext;
  onDismiss: () => void;
  children: ReactNode;
  footer?: ReactElement;
}

/**
 * Scaffold only — not wired to anything yet. A future slide-in-panel
 * surface (e.g. a persistent side panel that stays mounted alongside the
 * page instead of presenting over it, for a "fill this out while I keep
 * working" workflow) would implement the same props shape as FormScreen/
 * FormSheet so FormHost can pick it as a third surface without changing
 * its own logic.
 */
export function FormPanel(props: FormPanelProps): ReactElement | null {
  return null;
}
