import React from "react";
import { toast as sonnerToast } from "sonner-native";
import { ToastCardContent } from "./toast-card-content";
import type { ToastCardProps } from "./types";

/** Native needs no close-button chrome — every `toast.custom(...)` element
 * is already wrapped in sonner-native's own `ToastSwipeHandler`, so
 * swipe-to-dismiss works with zero extra code. See toaster.tsx for the
 * swipe direction. */
export function ToastCard(props: ToastCardProps) {
  // Re-invokes sonner-native's toast.custom for this same id (a same-id
  // update — see toast-shared.ts's `render`); reusing the same element
  // type/position lets React preserve ToastCardContent's `expanded` state.
  // `duration` must be passed explicitly: omitting it falls back to the
  // Toaster's default duration, not this toast's existing one, silently
  // resetting the timer on every expand/collapse. For a content toast it's
  // forced to Infinity (matching toast.tsx) since that duration prop only
  // drives the library's own dismiss timer, not ToastCardContent's.
  function handleExpandedChange(expanded: boolean) {
    sonnerToast.custom(<ToastCard {...props} />, {
      id: props.id,
      duration: props.content ? Infinity : props.duration,
      dismissible: expanded ? false : props.dismissible,
    });
  }

  return (
    <ToastCardContent
      {...props}
      onExpandedChange={handleExpandedChange}
      onRequestDismiss={() => sonnerToast.dismiss(props.id)}
    />
  );
}
