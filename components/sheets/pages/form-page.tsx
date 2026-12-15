import { useState } from "react";
import { Text, View } from "react-native";
import { FormHeader, FormStepBody } from "@/components/forms/form-renderer";
import { useFormRuntime } from "@/components/forms/use-form-runtime";
import { getForm } from "@/lib/forms/registry";
import { registerSheet, type SheetPageProps } from "@/lib/sheets/registry";
import type { FormContext, FormDefinition, FormDraft } from "@/types/forms";
import { useSheet, useSheetChrome } from "../sheet-context";

/**
 * A "sheet"-presentation form as sheet pages: every step is its own page
 * on the sheet's stack — Next pushes the next step, Back (the footer's or
 * the header chevron) pops to the previous one. Each step page reads the
 * same draft (hooks/use-draft via useFormRuntime, keyed by form + context),
 * so the form always knows where it is, whichever page is on top. A draft
 * resumed mid-way opens straight on its saved step. Opened by forms.open(),
 * whose `formBase` param records the depth the form's first step sits at,
 * so finishing it returns to whatever page opened it (or closes the sheet
 * when the form *is* the sheet).
 */
function FormSheetPage({ params }: SheetPageProps) {
  const { formId, step, formBase, ...context } = params;
  const definition = formId ? getForm(formId) : undefined;
  if (!definition) {
    return (
      <View className="px-4 py-10">
        <Text className="text-center text-sm text-muted-foreground">
          Unknown form.
        </Text>
      </View>
    );
  }
  return (
    <ResolvedFormPage
      definition={definition}
      context={context as FormContext}
      stepParam={step}
      base={Number(formBase ?? 1)}
      params={params}
    />
  );
}

function ResolvedFormPage<TDraft extends FormDraft>({
  definition,
  context,
  stepParam,
  base,
  params,
}: {
  definition: FormDefinition<TDraft>;
  context: FormContext;
  stepParam?: string;
  base: number;
  params: Record<string, string | undefined>;
}) {
  const sheet = useSheet();

  // Done or cancelled: drop this form's pages — back to the page that
  // opened it, or close the sheet when the form is the whole sheet.
  const leave = () => {
    if (base <= 1) {
      sheet.close();
      return;
    }
    sheet.popTo(base - 1);
  };

  const navigateStep = (next: number, current: number) => {
    if (next > current) {
      sheet.push("form", { ...params, step: String(next) });
    } else if (sheet.depth > base) {
      sheet.back();
    } else {
      // Resumed mid-way: there's no earlier page to pop to — swap in place.
      sheet.replace("form", { ...params, step: String(next) }, "back");
    }
  };

  const {
    draft,
    setDraft,
    saving,
    error,
    handleBack,
    handleNext,
    isLast,
    requestDismiss,
  } = useFormRuntime(
    definition,
    context,
    leave,
    true /* guardUnsavedChanges */,
    true /* sheet */,
    sheet.sheetRef,
    navigateStep,
  );

  // This page shows the step it was pushed for; the first page of a
  // resumed draft shows the draft's own step. Fixed for the page's life —
  // a step change is a different page.
  const [shownStep] = useState(() =>
    stepParam != null ? Number(stepParam) : draft.step,
  );
  const stepDraft = { ...draft, step: shownStep };

  useSheetChrome({
    header: (
      <FormHeader
        definition={definition}
        context={context}
        draft={stepDraft}
        onDismiss={leave}
        presentation="sheet"
      />
    ),
    headerKey: `${definition.id}:${shownStep}:${draft.savedStep}`,
    dismissable: false,
    onRequestClose: requestDismiss,
    actions: [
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
    ],
  });

  return (
    <FormStepBody
      definition={definition}
      draft={stepDraft}
      setDraft={setDraft}
      context={context}
      direction="forward"
      // The sheet slides the page itself; the step doesn't slide again.
      animateEnter={false}
      error={error}
      presentation="sheet"
    />
  );
}

registerSheet({ id: "form", Page: FormSheetPage });
