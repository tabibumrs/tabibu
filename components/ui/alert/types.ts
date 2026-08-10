/** Mirrors React Native's own Alert types exactly, so a call site can swap
 * `import { Alert } from "react-native"` for `import { Alert } from
 * "@/components/ui/alert"` with zero other changes. */
export type AlertButtonStyle = "default" | "cancel" | "destructive";

export interface AlertButton {
  text?: string;
  onPress?: () => void;
  style?: AlertButtonStyle;
  /** Visually emphasized (filled, bold) — see alert.tsx's own button
   * styling. iOS treats this as the button auto-focused/highlighted by the
   * system; here it just controls which button (if any) gets the filled
   * "default" treatment when none of the buttons are explicitly styled
   * "default". */
  isPreferred?: boolean;
}

export interface AlertOptions {
  /** Tapping the backdrop (or, on Android, the hardware back button)
   * dismisses without invoking any button's onPress — mirrors RN's own
   * default of `true`. */
  cancelable?: boolean;
  onDismiss?: () => void;
}

export interface AlertStatic {
  alert(
    title: string,
    message?: string,
    buttons?: AlertButton[],
    options?: AlertOptions,
  ): void;
}
