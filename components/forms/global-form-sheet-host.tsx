import { useRef } from "react";
import type { BottomSheetMethods } from "@/components/ui/bottom-sheet";
import { getForm } from "@/lib/forms/registry";
import { useUIStore } from "@/store/ui-store";
import type { FormContext, FormDefinition, FormDraft } from "@/types/forms";
import { FormStepBody } from "./form-renderer";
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
  const sheetRef = useRef<BottomSheetMethods>(null);
  // Fires once the sheet has actually finished dismissing — only then is
  // it safe to clear the store (which unmounts this host).
  const onDismiss = () => useUIStore.getState().closeFormSheet();
  // What the runtime calls on successful completion: ask the sheet to
  // dismiss itself natively; `onDismiss` above follows. Cancel paths (the
  // footer's Back on step 0, the X button) go through the guarded
  // `requestDismiss` returned below instead — see useFormRuntime's own
  // comment on why completion doesn't need the guard but those do.
  const rawDismiss = () => {
    void sheetRef.current?.dismiss();
  };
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
    requestDismiss,
  } = useFormRuntime(
    definition,
    context,
    rawDismiss,
    true /* guardUnsavedChanges */,
    true /* sheet */,
    sheetRef,
  );

  return (
    <FormSheet
      definition={definition}
      context={context}
      draft={draft}
      onDismiss={onDismiss}
      sheetRef={sheetRef}
      dismissable={false}
      onRequestClose={requestDismiss}
      actions={[
        {
          key: "back",
          label: "Back",
          icon: "chevron.left",
          onPress: handleBack,
          disabled: saving,
        },
        {
          key: "next",
          label: isLast ? "Submit" : "Next",
          icon: isLast ? "checkmark" : "chevron.right",
          onPress: handleNext,
          primary: true,
          loading: saving,
        },
      ]}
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
