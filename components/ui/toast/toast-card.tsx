import React from "react";
import { toast as sonnerToast } from "sonner-native";
import { ToastCardContent } from "./toast-card-content";
import type { ToastCardProps } from "./types";

/**
 * Native needs no close-button chrome — every custom `toast.custom(...)`
 * element is still wrapped in sonner-native's own `ToastSwipeHandler`
 * (confirmed from `node_modules/sonner-native/src/toast.tsx`), so
 * swipe-to-dismiss already works with zero extra code here. See
 * toaster.tsx for the swipe direction.
 */
export function ToastCard(props: ToastCardProps) {
  // Re-invokes sonner-native's own toast.custom for this same id — a
  // normal same-id update (see toast-shared.ts's `render` doc comment).
  // Reusing the exact same <ToastCard {...props}/> element type at the
  // same tree position is what lets React preserve ToastCardContent's own
  // internal `expanded` state across this self-triggered update, rather
  // than resetting it.
  //
  // `duration` must be passed explicitly on every re-invoke — omitting it
  // doesn't mean "leave it alone." A same-id update's merge
  // (node_modules/sonner-native/src/toaster.tsx's addToastHandler) does
  // `duration: options.duration ?? duration`, where that fallback
  // `duration` is the *Toaster's own default* (a few seconds), not this
  // toast's existing value — so leaving it out would silently reset the
  // library's own timer duration on every expand/collapse. And for a
  // content toast specifically it must be Infinity, not `props.duration`
  // — matching toast.tsx's own `custom()` (props.duration here is the
  // caller's real intended value, since content toasts drive their own
  // setTimeout-based auto-dismiss in ToastCardContent instead of the
  // library's; only the library's own copy needs forcing to Infinity).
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
