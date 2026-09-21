import { useNavigation } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { Alert } from "@/components/ui/alert";

interface UseUnsavedChangesGuardOptions {
  /** True while there's a draft worth protecting — the guard is a no-op otherwise. */
  when: boolean;
  /** Called if the user picks "Discard Draft", before navigation proceeds. */
  onDiscard: () => void;
  title?: string;
  message?: string;
}

/**
 * Blocks leaving the current screen while `when` is true, prompting with a
 * native 3-button alert — mirrors iOS's own Mail/Notes "unsaved draft"
 * pattern (a system alert is the right call for a disruptive navigation
 * interrupt, not a custom in-app dialog). Generic and reusable by any
 * screen backed by hooks/use-draft.ts, not just patient registration.
 */
export function useUnsavedChangesGuard(
  opts: UseUnsavedChangesGuardOptions,
): void {
  const {
    when,
    onDiscard,
    title = "Unsaved Changes",
    message = "You have unsaved changes. Keep your draft to resume later, or discard it.",
  } = opts;
  const navigation = useNavigation();

  usePreventRemove(when, ({ data }) => {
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
}
