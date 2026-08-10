import React from "react";
import { toast as sonnerToast } from "sonner";
import { ToastCard } from "./toast-card";
import { createToastAPI, type CustomToastFn } from "./toast-shared";
import type { ToastCardProps } from "./types";

/** sonner's own `toast.custom` is a render-prop — `(id) => ReactElement` —
 * so the id it hands back is authoritative; we still pass our own
 * generated id through `data.id` (see toast-shared.ts) so a same-id
 * re-invocation (`.promise()`/`.progress()` updates) targets the right
 * existing toast rather than creating a new one. */
const custom: CustomToastFn = (props: ToastCardProps) =>
  // The *library's* own auto-dismiss timer is disabled for content toasts
  // (Infinity) — ToastCardContent runs its own setTimeout-based
  // auto-dismiss instead, reading `props.duration` below (passed to the
  // *element*, untouched) as the caller's real intended duration. Only
  // `data.duration` (what sonner itself acts on) is forced to Infinity —
  // matching toast.tsx's identical native-side handling.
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
