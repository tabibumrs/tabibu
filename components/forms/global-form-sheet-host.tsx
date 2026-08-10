import { getForm } from "@/lib/forms/registry";
import { useUIStore } from "@/store/ui-store";
import type { FormContext, FormDefinition, FormDraft } from "@/types/forms";
import { FormFooter, FormStepBody } from "./form-renderer";
import { FormSheet } from "./form-sheet";
import { useFormRuntime } from "./use-form-runtime";

/**
 * Mounted once at the app root (app/_layout.tsx, sibling to <Toaster/>) —
 * the counterpart to components/forms/form-host.tsx for
 * "sheet"-presentation forms, which lib/forms/runtime.ts's forms.open()
 * triggers via ui-store's activeFormSheet instead of navigating. No route,
 * no URL change, no back-stack entry — a lightweight overlay reachable
 * from anywhere in the app.
 */
export function GlobalFormSheetHost() {
  const active = useUIStore((s) => s.activeFormSheet);
  if (!active) return null;

  const definition = getForm(active.formId);
  if (!definition) return null; // nothing to show — no route to fall back to here

  return (
    <ResolvedFormSheetHost definition={definition} context={active.context} />
  );
}

function ResolvedFormSheetHost<TDraft extends FormDraft>({
  definition,
  context,
}: {
  definition: FormDefinition<TDraft>;
  context: FormContext;
}) {
  const onDismiss = () => useUIStore.getState().closeFormSheet();
  const {
    draft,
    setDraft,
    saving,
    error,
    direction,
    animateEnter,
    handleBack,
    handleNext,
    isLast,
  } = useFormRuntime(
    definition,
    context,
    onDismiss,
    /* guardUnsavedChanges */ false,
  );

  return (
    <FormSheet
      definition={definition}
      context={context}
      draft={draft}
      onDismiss={onDismiss}
      footer={
        <FormFooter
          onBack={handleBack}
          onNext={handleNext}
          saving={saving}
          isLast={isLast}
        />
      }
    >
      <FormStepBody
        definition={definition}
        draft={draft}
        setDraft={setDraft}
        context={context}
        direction={direction}
        animateEnter={animateEnter}
        error={error}
        presentation="sheet"
      />
    </FormSheet>
  );
}
