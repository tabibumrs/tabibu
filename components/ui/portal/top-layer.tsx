import type { ReactNode } from "react";
import { FullWindowOverlay } from "react-native-screens";

/**
 * Where the app-wide feedback hosts (toasts, alerts, the refresh pill)
 * mount, so they draw above an open sheet — every screen's global sheet is
 * presented natively above React's root view.
 *
 * iOS (this file): FullWindowOverlay puts them in a window above every
 * sheet/modal, passing touches through wherever nothing is drawn — the
 * same layer OverlayHost uses for portaled popovers.
 *
 * Unlike OverlayHost, always present — these hosts draw unprompted. See
 * top-layer.android.tsx and top-layer.web.tsx.
 */
export function TopLayer({ children }: { children: ReactNode }) {
  return <FullWindowOverlay>{children}</FullWindowOverlay>;
}
