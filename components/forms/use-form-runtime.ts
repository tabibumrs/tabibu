import { useRef, useState } from "react";
import * as Haptics from "expo-haptics";
import { useDraft } from "@/hooks/use-draft";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { buildInstanceId } from "@/lib/forms/instance";
import { formScreenPath } from "@/lib/forms/runtime";
import type { FormContext, FormDefinition, FormDraft } from "@/types/forms";

/**
 * Step-orchestration machine (draft persistence, validate-save-advance,
 * back/dismiss, animation direction) shared by form-host.tsx and
 * global-form-sheet-host.tsx so both hosts behave identically.
 */
export function useFormRuntime<TDraft extends FormDraft>(
  definition: FormDefinition<TDraft>,
  context: FormContext,
  onDismiss: () => void,
  // false for the sheet host — usePreventRemove guards a route's removal,
  // and GlobalFormSheetHost isn't a routed screen. Draft persistence is
  // unaffected either way; this only gates the confirm-before-dismiss prompt.
  guardUnsavedChanges = true,
) {
  const instanceId = buildInstanceId(definition.id, context);

  const {
    value: draft,
    setValue: setDraft,
    discard,
  } = useDraft<TDraft>({
    module: "forms",
    entryId: instanceId,
    type: "new",
    label: definition.label,
    subtitle: definition.describeContext?.(context),
    screen: formScreenPath(definition.id, context),
    formId: definition.id,
    context,
    presentation: definition.presentation ?? "screen",
    initial: definition.initialDraft(context),
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Mutated during render, not via useEffect — an effect-derived direction
  // would compute after Reanimated's `entering` animation already started
  // with a stale value, visibly wrong rather than one frame late.
  const prevStepRef = useRef(draft.step);

  type Direction = "forward" | "back";
  const direction: Direction =
    draft.step >= prevStepRef.current ? "forward" : "back";
  prevStepRef.current = draft.step;

  // Step 0 skips its internal slide-in — the surrounding layout may not
  // have settled yet on first mount, and racing Reanimated's `entering`
  // against it can leave the card off-center permanently. The modal's own
  // transition already covers the form's initial appearance; later
  // step-to-step transitions are unaffected since layout is stable by then.
  const isInitialRenderRef = useRef(true);
  const animateEnter = !isInitialRenderRef.current;
  isInitialRenderRef.current = false;

  useUnsavedChangesGuard({
    when:
      guardUnsavedChanges &&
      draft.step > 0 &&
      draft.savedStep < definition.steps.length - 1,
    onDiscard: discard,
  });

  function handleBack() {
    if (draft.step > 0) {
      setDraft({ ...draft, step: draft.step - 1 });
    } else {
      onDismiss();
    }
  }

  async function handleNext() {
    setError(null);
    const step = definition.steps[draft.step];
    const validationError = step.validate?.(draft) ?? null;
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    const result = await step.save(draft, setDraft, context);
    setSaving(false);

    // Unconditional — persist whatever succeeded, even on failure (see
    // StepResult's own doc comment).
    setDraft(result.draft);

    if (!result.ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError(result.error);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    const isLast = draft.step === definition.steps.length - 1;
    if (isLast) {
      discard();
      (definition.onComplete ?? onDismiss)(result.draft, context);
      return;
    }
    setDraft({
      ...result.draft,
      savedStep: Math.max(result.draft.savedStep, draft.step),
      step: draft.step + 1,
    });
  }

  return {
    draft,
    setDraft,
    saving,
    error,
    direction,
    animateEnter,
    handleBack,
    handleNext,
    isLast: draft.step === definition.steps.length - 1,
  };
}
