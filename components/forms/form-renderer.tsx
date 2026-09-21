import { Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { entering, exiting } from "@/components/ui/animate";
import { Button } from "@/components/ui/button";
import {
  DynamicForm,
  type FieldConfig,
  type FormValues,
} from "@/components/ui/dynamic-form";
import { HapticPressable } from "@/components/ui/haptic-pressable";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { StepProgress } from "@/components/ui/step-progress";
import { useThemeColor } from "@/hooks/use-theme-color";
import type { FormContext, FormDefinition, FormDraft } from "@/types/forms";

/**
 * The pieces a FormDefinition renders through, kept presentation-agnostic
 * (no opinion on scrolling or where they sit on screen) so FormScreen and
 * FormSheet can each slot them into whichever container fits their own
 * surface — a full-page scroll body vs. BottomSheet's own pinned
 * header/footer + scrollable children slots.
 *
 * Header/footer adapt by step count instead of existing in separate
 * single-step/multi-step versions — a form with one step (built via
 * lib/forms/single-step-form.tsx) renders identically to what a dedicated
 * single-step component would; a form with several steps additionally
 * shows StepProgress and a "Next" (vs "Submit") advance label.
 */

interface FormHeaderProps<TDraft extends FormDraft> {
  definition: FormDefinition<TDraft>;
  context: FormContext;
  draft: TDraft;
  onDismiss: () => void;
}

export function FormHeader<TDraft extends FormDraft>({
  definition,
  context,
  draft,
  onDismiss,
}: FormHeaderProps<TDraft>) {
  const subtitle = definition.describeContext?.(context);
  const isMultiStep = definition.steps.length > 1;
  const iconMuted = useThemeColor("muted-foreground");
  return (
    <View className="overflow-hidden">
      <View className="gap-3 px-4 py-3">
        <View className="flex-row items-center gap-3">
          <HapticPressable
            onPress={onDismiss}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close"
            className="h-9 w-9 items-center justify-center rounded-full border-continuous border border-border bg-card"
          >
            <IconSymbol name="xmark" size={16} color={iconMuted} />
          </HapticPressable>
          <View className="flex-1">
            <Text className="text-base font-bold text-foreground">
              {definition.label}
            </Text>
            {subtitle ? (
              <Text className="text-sm text-muted-foreground">{subtitle}</Text>
            ) : null}
          </View>
        </View>
        {isMultiStep ? (
          <StepProgress
            steps={definition.steps.map((s) => ({ id: s.id, label: s.label }))}
            current={draft.step}
            completedUpTo={draft.savedStep}
            className="max-w-4xl self-center w-full"
          />
        ) : null}
      </View>
    </View>
  );
}

interface FormBodyProps {
  fields: FieldConfig[];
  values: FormValues;
  onFieldChange: (key: string, value: unknown) => void;
}

export function FormBody({ fields, values, onFieldChange }: FormBodyProps) {
  return (
    <View className="gap-4 p-4">
      <DynamicForm fields={fields} values={values} onChange={onFieldChange} />
    </View>
  );
}

interface FormFooterProps {
  /** Goes to the previous step if there is one, otherwise dismisses the
   * form — one control doing whichever is locally correct, rather than
   * separate Cancel/Back buttons. */
  onBack: () => void;
  onNext: () => void;
  saving: boolean;
  /** True on a single-step form's only step, or a multi-step form's final
   * step — reads "Submit" instead of "Next". */
  isLast: boolean;
}

export function FormFooter({
  onBack,
  onNext,
  saving,
  isLast,
}: FormFooterProps) {
  const primaryForeground = useThemeColor("primary-foreground");
  return (
    <View className="overflow-hidden">
      <View className="flex-row items-center justify-between gap-3 px-4 py-3">
        <Button
          size="sm"
          variant="ghost"
          onPress={onBack}
          disabled={saving}
          className="h-10 min-h-0 rounded-full px-4"
          textClassName="text-sm"
        >
          Back
        </Button>
        <Button
          size="sm"
          onPress={onNext}
          loading={saving}
          className="h-10 min-h-0 rounded-full px-6"
          textClassName="text-sm"
          haptic={isLast}
          icon={
            isLast ? (
              <IconSymbol name="checkmark" size={15} color={primaryForeground} />
            ) : undefined
          }
        >
          {isLast ? "Submit" : "Next"}
        </Button>
      </View>
    </View>
  );
}

interface FormStepBodyProps<TDraft extends FormDraft> {
  definition: FormDefinition<TDraft>;
  draft: TDraft;
  setDraft: (next: TDraft) => void;
  context: FormContext;
  direction: "forward" | "back";
  /** False only for the form's very first rendered step — see
   * use-form-runtime.ts's own doc comment on why that one skips the slide
   * animation (racing the surrounding max-w-4xl/self-center layout before
   * it's settled can leave the card stuck off-center on wide layouts). */
  animateEnter: boolean;
  error: string | null;
  presentation: "screen" | "sheet";
}

/** The whole step (heading + fields), animated as one unit on step
 * transitions — matches register.tsx's own Animated.View, which slides
 * the entire card, not just the content inside a static card. */
export function FormStepBody<TDraft extends FormDraft>({
  definition,
  draft,
  setDraft,
  context,
  direction,
  animateEnter,
  error,
  presentation,
}: FormStepBodyProps<TDraft>) {
  const CurrentFields = definition.steps[draft.step].Fields;
  const isMultiStep = definition.steps.length > 1;
  // Sheet mode already sits inside BottomSheet's own elevated surface — Screen mode gets
  // register.tsx's exact card treatment.
  const cardClassName =
    presentation === "screen"
      ? "gap-5 rounded-2xl bg-card border border-border p-5 border-continuous"
      : "gap-5";

  return (
    <Animated.View
      key={draft.step}
      entering={
        animateEnter
          ? direction === "forward"
            ? entering.slideInRight
            : entering.slideInLeft
          : undefined
      }
      exiting={
        direction === "forward" ? exiting.slideOutLeft : exiting.slideOutRight
      }
      className={cardClassName}
    >
      {error ? <Text className="text-sm text-danger">{error}</Text> : null}
      {isMultiStep ? (
        <Text className="text-lg font-bold text-foreground">
          {definition.steps[draft.step].label}
        </Text>
      ) : null}
      <CurrentFields draft={draft} setDraft={setDraft} context={context} />
    </Animated.View>
  );
}
