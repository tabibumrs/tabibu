import type { ReactNode } from "react";
import { FullWindowOverlay } from "react-native-screens";

/**
 * Where PanelPortalHost (Popover/Menu/Select/DatePicker content) mounts, so
 * portaled content draws above native sheets (TrueSheet) and modals.
 *
 * iOS (this file): those present in their own UIViewController layer, above
 * React's z-order — FullWindowOverlay puts the portal in a window above
 * them, and passes touches through wherever nothing is drawn.
 *
 * See overlay-host.android.tsx and overlay-host.web.tsx for the other two.
 * https://sheet.lodev09.com/guides/overlays
 */
export function OverlayHost({ children }: { children: ReactNode }) {
  return <FullWindowOverlay>{children}</FullWindowOverlay>;
}
