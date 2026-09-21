import React from "react";
import { toast as sonnerToast } from "sonner-native";
import { ToastCard } from "./toast-card";
import { createToastAPI, type CustomToastFn } from "./toast-shared";
import type { ToastCardProps } from "./types";

/** sonner-native's `toast.custom` takes a plain `ReactElement`, not a
 * render-prop, so it doesn't hand back an id the way web's does — we
 * generate + pass our own via `data.id` (see toast-shared.ts). */
const custom: CustomToastFn = (props: ToastCardProps) => {
  // A content toast nests toast-card-content.tsx's own swipe-to-reveal Pan
  // gesture inside sonner-native's swipe-to-dismiss Pan, and on real phones
  // that can still misfire into an accidental dismiss. `dismissible: false`
  // short-circuits every branch of the library's Pan handler, so neither
  // gesture can dismiss the card regardless of arena resolution. Web has no
  // competing gesture and keeps its own dynamic toggle (toast-card.web.tsx).
  const dismissible =
    props.content && props.dismissible === undefined
      ? false
      : props.dismissible;
  // The library's own auto-dismiss timer can't be paused once started, so
  // it's disabled (Infinity) for content toasts; ToastCardContent runs its
  // own setTimeout-based auto-dismiss instead, reading the untouched
  // `props.duration` below as the caller's real intent.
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
