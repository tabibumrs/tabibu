import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Returns safe-area values adjusted for modal presentation.
 * On Android, modals don't consume the status-bar inset automatically,
 * so callers must apply `top` as marginTop/paddingTop on their root view.
 * On iOS and web the system handles it, so `top` is 0.
 */
export function useModalInsets() {
  const insets = useSafeAreaInsets();
  return {
    top: Platform.OS === "android" ? insets.top : 0,
    bottom: insets.bottom,
    left: insets.left,
    right: insets.right,
  };
}
