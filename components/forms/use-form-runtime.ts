import { useRef, useState } from "react";
import * as Haptics from "expo-haptics";
import { useDraft } from "@/hooks/use-draft";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { buildInstanceId } from "@/lib/forms/instance";
import { formScreenPath } from "@/lib/forms/runtime";
import type { FormContext, FormDefinition, FormDraft } from "@/types/forms";

/**
 * The step-orchestration machine every form host renders through — draft
 * persistence, validate-then-save-then-advance, back/dismiss, and the
 * forward/back animation direction. Written once here so the routed host
 * (components/forms/form-host.tsx) and the global sheet host
 * (components/forms/global-form-sheet-host.tsx) share identical behavior
 * instead of maintaining two copies.
 */
export function useFormRuntime<TDraft extends FormDraft>(
  definition: FormDefinition<TDraft>,
  context: FormContext,
  onDismiss: () => void,
  // false for the sheet host — usePreventRemove (inside
  // useUnsavedChangesGuard) guards a *route's* removal; GlobalFormSheetHost
  // isn't a routed screen, so the guard has nothing to attach to there.
  // The draft itself still persists via useDraft either way — this only
  // affects whether a confirm-before-dismiss prompt appears.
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
    initial: definition.initialDraft(context),
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Mutated during render, not via useEffect — Reanimated's `entering`
  // animation fires once at mount, so an effect-derived direction would
  // compute after the step's Animated.View already started animating with
  // a stale value, visibly wrong on every transition rather than one
  // frame late. Degenerates trivially for a 1-step form (no transition
  // ever happens since draft.step never changes).
  const prevStepRef = useRef(draft.step);

  type Direction = "forward" | "back";
  const direction: Direction =
    draft.step >= prevStepRef.current ? "forward" : "back";
  prevStepRef.current = draft.step;

  // The form's very first rendered step mounts while the surrounding
  // max-w-4xl/self-center layout may not have settled yet (most visible on
  // wide/iPad layouts) — Reanimated's `entering` animation measures its
  // slide distance against whatever layout exists at that exact moment, so
  // racing it can leave the card settled off-center permanently (nothing
  // re-triggers the animation once it's "done"). The native modal's own
  // transition already covers the form's initial appearance, so skip the
  // extra internal slide-in for step 0 only — real step-to-step
  // transitions (Part of FormStepBody's `entering`) happen well after the
  // layout has been stable, so they're unaffected.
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
