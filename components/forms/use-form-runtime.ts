import { useRef, useState } from "react";
import * as Haptics from "expo-haptics";
import { useDraft } from "@/hooks/use-draft";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { buildInstanceId } from "@/lib/forms/instance";
import { formScreenPath } from "@/lib/forms/runtime";
import { diff } from "@/lib/forms";
import type { FormContext, FormDefinition, FormDraft } from "@/types/forms";
import type { BottomSheetMethods } from "@/components/ui/bottom-sheet/bottom-sheet";

/**
 * Step-orchestration machine (draft persistence, validate-save-advance,
 * back/dismiss, animation direction) shared by form-host.tsx and
 * components/sheets/pages/form-page.tsx so both behave identically.
 */
export function useFormRuntime<TDraft extends FormDraft>(
  definition: FormDefinition<TDraft>,
  context: FormContext,
  onDismiss: () => void,
  // false for the sheet host — usePreventRemove guards a route's removal,
  // and a sheet page isn't a routed screen. Draft persistence is
  // unaffected either way; this only gates the confirm-before-dismiss prompt.
  guardUnsavedChanges = true,
  sheet = false,
  // Optional — only form-host.tsx's screen mode omits it, since
  // useUnsavedChangesGuard only reads sheetRef when `sheet` is true.
  sheetRef?: React.RefObject<BottomSheetMethods | null>,
  // Sheet pages only (components/sheets/pages/form-page.tsx) — called with
  // the step being moved to, after the draft is updated, so each step can
  // be its own page on the sheet's stack (Next pushes, Back pops) while the
  // draft stays the single source of where the form is.
  navigateStep?: (next: number, current: number) => void,
) {
  const instanceId = buildInstanceId(definition.id, context);
  const initialDraft = definition.initialDraft(context);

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
    initial: initialDraft,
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

  // `step`/`savedStep` alone only ever catch a *multi*-step form that's
  // been navigated past its first step — a single-step form's `step` stays
  // 0 for its whole life, so that check alone can never fire no matter how
  // many fields the user fills in. `diff` against the form's own
  // `initialDraft(context)` (excluding the two host-bookkeeping fields
  // themselves) catches real field edits on ANY form, step count aside;
  // the step-progress check stays alongside it for a multi-step form where
  // the user has advanced past a step with no fields of its own to edit
  // (rare, but real progress worth protecting either way).
  const { step: _initialStep, savedStep: _initialSavedStep, ...initialFields } =
    initialDraft;
  const { step: _draftStep, savedStep: _draftSavedStep, ...draftFields } =
    draft;
  const hasFieldEdits =
    Object.keys(diff(initialFields, draftFields)).length > 0;

  const { requestDismiss } = useUnsavedChangesGuard({
    when:
      guardUnsavedChanges &&
      (hasFieldEdits ||
        (draft.step > 0 && draft.savedStep < definition.steps.length - 1)),
    onDiscard: discard,
    sheet: sheet,
    sheetRef: sheetRef,
  });

  function handleBack() {
    if (draft.step > 0) {
      setDraft({ ...draft, step: draft.step - 1 });
      navigateStep?.(draft.step - 1, draft.step);
    } else if (sheet) {
      // Screen mode's onDismiss (router.back()) is its own interception
      // point via usePreventRemove; sheet mode has no such automatic hook,
      // so it goes through the guard's own requestDismiss instead — see
      // useUnsavedChangesGuard's doc comment for why the two differ.
      requestDismiss();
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
    navigateStep?.(draft.step + 1, draft.step);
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
    /** Sheet mode only — wire to BottomSheet's `onRequestClose` so its X
     * button (rendered when `dismissable={false}`) goes through the same
     * Keep/Discard guard as the step-0 Back button above. */
    requestDismiss,
  };
}
