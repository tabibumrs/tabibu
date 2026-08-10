import React from "react";
import { Toaster as SonnerToaster } from "sonner-native";

/** Top-center is the only "top" position sonner-native's Toaster supports
 * (no left/right variants natively). `swipeToDismissDirection="up"`
 * matches real native notification convention — see toast-card-content.tsx
 * / toast-card.native.tsx's own doc comments for why content-reveal was
 * deliberately kept off this same axis (the shared "Show More" button is
 * the one reveal mechanism on both platforms instead). Max width is
 * enforced per-card, not here — sonner-native's Toaster has no maxWidth prop. */
export function Toaster() {
  return <SonnerToaster position="top-center" swipeToDismissDirection="up" />;
}
