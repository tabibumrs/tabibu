import { useNavigation } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import type { BottomSheetMethods } from "@/components/ui/bottom-sheet";
import { Alert } from "@/components/ui/alert";

interface UseUnsavedChangesGuardOptions {
  /** True while there's a draft worth protecting — the guard is a no-op otherwise. */
  when: boolean;
  /** Called if the user picks "Discard Draft", before navigation proceeds
   * (screen mode) or before the sheet dismisses (sheet mode). */
  onDiscard: () => void;
  title?: string;
  message?: string;
  /** Sheet mode instead of screen mode — see this hook's own doc comment. */
  sheet?: boolean;
  /** Required when `sheet` is true — `requestDismiss()` calls
   * `sheetRef.current.dismiss()` once the guard clears. */
  sheetRef?: React.RefObject<BottomSheetMethods | null>;
}

export interface UseUnsavedChangesGuardResult {
  /**
   * Sheet mode only. Call this instead of dismissing the sheet directly —
   * it prompts Keep/Discard first when `when` is true, then dismisses; it
   * dismisses immediately with no prompt when `when` is false. Screen-mode
   * callers don't need this: `usePreventRemove` below already intercepts
   * `router.back()` on its own.
   */
  requestDismiss: () => void;
}

/**
 * Guards against losing an in-progress draft. Two genuinely different
 * mechanisms live behind one hook because the two surfaces offer different
 * primitives:
 *
 * - **Screen mode** (`sheet` false, the default): `usePreventRemove` can
 *   intercept a navigation-removal action *before* it takes effect and
 *   replay it later (`navigation.dispatch(data.action)`) — a true
 *   cancel-then-confirm flow, driven automatically by any back
 *   gesture/hardware-back/`router.back()` call.
 * - **Sheet mode** (`sheet` true): TrueSheet's own `onWillDismiss` has no
 *   way to cancel an in-flight interactive dismiss (swipe/backdrop-tap) —
 *   it only *reports* that dismissal is already happening, too late to stop
 *   it. There is no cancel-then-confirm equivalent here. The caller is
 *   expected to pair this with `<BottomSheet dismissable={false}>` (which
 *   disables the interactive gestures at the native level via TrueSheet's
 *   own `dismissible` prop — the actual "cancel" for this mode) and route
 *   its one remaining deliberate close affordance (BottomSheet's built-in X
 *   button) through `requestDismiss()`, so the same Keep/Discard prompt
 *   still gets a chance to run first.
 *
 * Both prompt with the same native 3-button alert, mirroring iOS's own
 * Mail/Notes "unsaved draft" pattern. Generic and reusable by any
 * screen/sheet backed by hooks/use-draft.ts, not just forms.
 */
export function useUnsavedChangesGuard(
  opts: UseUnsavedChangesGuardOptions,
): UseUnsavedChangesGuardResult {
  const {
    when,
    onDiscard,
    title = "Unsaved Changes",
    message = "You have unsaved changes. Keep your draft to resume later, or discard it.",
    sheet = false,
    sheetRef,
  } = opts;
  const navigation = useNavigation();

  // `!sheet && when` rather than skipping the hook call for sheet mode —
  // usePreventRemove must run on every render regardless (rules of hooks);
  // its own `when` argument is what actually no-ops it.
  usePreventRemove(!sheet && when, ({ data }) => {
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Keep Draft",
        onPress: () => navigation.dispatch(data.action),
      },
      {
        text: "Discard Draft",
        style: "destructive",
        onPress: () => {
          onDiscard();
          navigation.dispatch(data.action);
        },
      },
    ]);
  });

  function requestDismiss() {
    if (!sheet) return;
    if (!when) {
      void sheetRef?.current?.dismiss();
      return;
    }
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Keep Draft",
        onPress: () => {
          void sheetRef?.current?.dismiss();
        },
      },
      {
        text: "Discard Draft",
        style: "destructive",
        onPress: () => {
          onDiscard();
          void sheetRef?.current?.dismiss();
        },
      },
    ]);
  }

  return { requestDismiss };
}
