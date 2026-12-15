import type { ReactNode } from "react";

/**
 * Android: rendered inline. A sheet there is its own dialog window, and the
 * only way above it is another window — a Modal, which takes every touch
 * while open. OverlayHost can open one on demand for a popover; toasts and
 * alerts draw unprompted and briefly, and a window that blocks the app for
 * the life of every toast is worse than a toast under a sheet.
 */
export function TopLayer({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
