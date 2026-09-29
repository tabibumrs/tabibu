import type { ReactNode } from "react";
import { Modal } from "react-native";
import { dispatchBackPress } from "@/hooks/use-back-handler";
import { usePortalActive } from "./portal";

/**
 * Android: TrueSheet presents in its own native dialog window, above the
 * activity's root view — nothing rendered in that root can draw over it.
 * Only another window opened after it can, which is what a `Modal` is.
 *
 * Visible *only* while something is portaled. A Modal is a real window that
 * takes every touch across the screen, so an always-visible one (the
 * previous approach) left the app underneath untouchable. Opened on demand,
 * it stacks above the sheet exactly when a date picker or popover needs it,
 * and there's no window at all the rest of the time.
 */
export function OverlayHost({ children }: { children: ReactNode }) {
  const active = usePortalActive();
  return (
    <Modal
      visible={active}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      hardwareAccelerated
      // While this is visible Android sends the back button here instead of
      // to BackHandler — forward it to whichever overlay registered one.
      onRequestClose={dispatchBackPress}
    >
      {children}
    </Modal>
  );
}
