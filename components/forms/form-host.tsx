import { router, useLocalSearchParams } from "expo-router";
import { NotFound } from "@/components/shared/not-found";
import { getForm } from "@/lib/forms/registry";
import type { FormContext, FormDefinition, FormDraft } from "@/types/forms";
import { FormFooter, FormStepBody } from "./form-renderer";
import { FormScreen } from "./form-screen";
import { useFormRuntime } from "./use-form-runtime";

/**
 * The route's own logic component (app)/new-form.tsx renders only
 * this). Resolves `formId` + the rest of the query params (the context) to
 * a registered FormDefinition, then renders it via FormScreen — "screen"
 * is the only presentation this routed path ever renders; a
 * "sheet"-presentation form is intercepted by lib/forms/runtime.ts's
 * forms.open() before it ever navigates here (see
 * components/forms/global-form-sheet-host.tsx). The registry is empty
 * until lib/forms/patients (etc.) is imported for its registerForm() side
 * effect — until then every open resolves to the "Unknown form" fallback
 * below, which is expected/by-design, not a crash.
 */
export function FormHost() {
  const params = useLocalSearchParams<Record<string, string>>();
  const { formId, ...context } = params;

  const definition = getForm(formId);
  if (!definition) {
    return <NotFound title="Unknown form." />;
  }

  return <ResolvedFormHost definition={definition} context={context} />;
}

function ResolvedFormHost<TDraft extends FormDraft>({
  definition,
  context,
}: {
  definition: FormDefinition<TDraft>;
  context: FormContext;
}) {
  const onDismiss = () => router.back();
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
  } = useFormRuntime(definition, context, onDismiss);

  return (
    <FormScreen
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
        presentation="screen"
      />
    </FormScreen>
  );
}
