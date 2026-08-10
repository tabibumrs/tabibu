import React from "react";
import { toast as sonnerToast } from "sonner-native";
import { ToastCard } from "./toast-card";
import { createToastAPI, type CustomToastFn } from "./toast-shared";
import type { ToastCardProps } from "./types";

/** sonner-native's `toast.custom` takes a plain `ReactElement`, not a
 * render-prop — it doesn't hand back an id the way web's does, so we
 * generate + pass our own via `data.id` up front (see toast-shared.ts). */
const custom: CustomToastFn = (props: ToastCardProps) => {
  // Native only: every custom toast is wrapped in sonner-native's own
  // swipe-to-dismiss Pan gesture (node_modules/sonner-native/src/
  // gestures.tsx), and a content toast now has a second, nested Pan of
  // its own (toast-card-content.tsx's swipe-to-reveal) sitting inside it.
  // Reported on real phones (not tablets, matching the same device-only
  // pattern as the earlier tap-triggers-dismiss bug) that this can still
  // result in an accidental dismiss on that swipe, and gesture-arena
  // resolution between two nested Pan recognizers isn't something that
  // can be fully verified by reading source alone. dismissible: false
  // sidesteps the question entirely — it short-circuits every branch of
  // sonner-native's own Pan handler (onBegin/onChange/onFinalize all
  // check `enabled: !promiseOptions && dismissible`), so neither gesture
  // can dismiss the card no matter how the arena resolves. Web isn't
  // affected (no competing native gesture recognizer there) and keeps its
  // own dynamic toggle — see toast-card.web.tsx.
  const dismissible =
    props.content && props.dismissible === undefined
      ? false
      : props.dismissible;
  // The *library's* own auto-dismiss timer gets disabled for content
  // toasts (Infinity) — it can't be paused once started (confirmed:
  // `timerStart.current` in sonner-native's own Toast.tsx only ever lets
  // `startTimer()` fire once), so it's unusable for "don't dismiss while
  // the user has content open." ToastCardContent runs its own
  // setTimeout-based auto-dismiss instead, reading `props.duration`
  // below — passed to the *element*, not overridden — as the caller's
  // real intended duration. Only `data.duration` (what the library itself
  // acts on) is forced to Infinity.
  const libraryDuration = props.content ? Infinity : props.duration;
  return sonnerToast.custom(<ToastCard {...props} dismissible={dismissible} />, {
    id: props.id,
    duration: libraryDuration,
    dismissible,
    invert: props.invert,
    onDismiss: props.onDismiss,
    onAutoClose: props.onAutoClose,
  });
};

export const toast = createToastAPI(
  custom,
  (id) => sonnerToast.dismiss(id),
  (id) => sonnerToast.wiggle(id),
);
