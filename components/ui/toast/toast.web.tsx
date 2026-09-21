import React from "react";
import { toast as sonnerToast } from "sonner";
import { ToastCard } from "./toast-card";
import { createToastAPI, type CustomToastFn } from "./toast-shared";
import type { ToastCardProps } from "./types";

/** sonner's `toast.custom` is a render-prop — `(id) => ReactElement` — so
 * its own id is authoritative; we still pass our generated id through
 * `data.id` (see toast-shared.ts) so a same-id re-invocation
 * (`.promise()`/`.progress()`) targets the right existing toast. */
const custom: CustomToastFn = (props: ToastCardProps) =>
  // The library's own auto-dismiss timer is disabled (Infinity) for
  // content toasts; ToastCardContent runs its own instead, reading the
  // untouched `props.duration` below — matching toast.tsx's native side.
  sonnerToast.custom(() => <ToastCard {...props} />, {
    id: props.id,
    duration: props.content ? Infinity : props.duration,
    dismissible: props.dismissible,
    invert: props.invert,
    onDismiss: props.onDismiss ? () => props.onDismiss!(props.id) : undefined,
    onAutoClose: props.onAutoClose
      ? () => props.onAutoClose!(props.id)
      : undefined,
  });

export const toast = createToastAPI(
  custom,
  (id) => sonnerToast.dismiss(id),
  () => {}, // wiggle: sonner (web) has no equivalent — no-op, per instruction.
);
