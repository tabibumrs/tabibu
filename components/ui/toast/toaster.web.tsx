import React from "react";
import { Toaster as SonnerToaster } from "sonner";

/** Positioning per design steer: top-right on web. Max width is enforced
 * per-card (CARD_MAX_WIDTH in toast-card-content.tsx), not here — neither
 * sonner nor sonner-native's Toaster has its own maxWidth prop. */
export function Toaster() {
  return <SonnerToaster position="top-right" />;
}
