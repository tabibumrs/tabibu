import type { ToastCardProps, ToastOptions, ToastProgressOptions } from "./types";

let counter = 1;
/** Native's `toast.custom(jsx, data)` doesn't auto-generate an id the way
 * web's render-prop form does (see toast.web.tsx/.native.tsx) — every
 * toast needs one anyway so `.promise()`/`.progress()` can re-invoke
 * `custom` with the same id to update an existing card. */
export function genToastId(): string {
  return `t-${counter++}`;
}

export type CustomToastFn = (props: ToastCardProps) => string | number;

/**
 * Builds the `toast(...)`/`.success()`/.../`.promise()`/`.progress()` API
 * from one platform-specific `custom` primitive — the part of
 * toast.web.tsx/.native.tsx that actually calls sonner's/sonner-native's
 * own `toast.custom(...)`. Kept here so the promise/progress orchestration
 * (which is identical on both platforms — see types.ts's own doc comment
 * on why `.promise()` is self-managed rather than leaning on either
 * library's built-in mechanics) isn't duplicated per platform.
 */
export function createToastAPI(
  custom: CustomToastFn,
  dismiss: (id?: string | number) => void,
  wiggle: (id: string | number) => void,
) {
  function render(
    variant: ToastCardProps["variant"],
    title: string,
    options?: ToastOptions,
  ) {
    const id = options?.id ?? genToastId();
    // `duration` here is passed through untouched (the caller's original
    // intent, or undefined) — NOT forced to Infinity, unlike the earlier
    // version of this function. Content toasts still need the
    // *library's own* auto-dismiss timer disabled (it can't be paused
    // once started — see toast.tsx/.web.tsx's own doc comment on why),
    // but that's now handled per-platform, right where each `custom()`
    // talks to the underlying library — this `duration` value survives
    // untouched into `ToastCardContent`'s own props instead, since it
    // drives that component's *own* self-managed auto-dismiss timer
    // (setTimeout-based, cancelled for good the first time the user
    // actually opens the content) rather than relying on the library's.
    return custom({ id, variant, title, ...options });
  }

  return Object.assign(
    (title: string, options?: ToastOptions) => render("default", title, options),
    {
      success: (title: string, options?: ToastOptions) =>
        render("success", title, options),
      error: (title: string, options?: ToastOptions) =>
        render("error", title, options),
      warning: (title: string, options?: ToastOptions) =>
        render("warning", title, options),
      info: (title: string, options?: ToastOptions) =>
        render("info", title, options),
      loading: (title: string, options?: ToastOptions) =>
        render("loading", title, { duration: Infinity, ...options }),
      dismiss,
      /** No-op on web (sonner has no equivalent) — see toast.web.tsx. */
      wiggle,
      /** Self-managed rather than either library's built-in promise
       * transition — see types.ts's doc comment for why. */
      promise: async <T,>(
        promise: Promise<T>,
        msgs: {
          loading: string;
          success: string | ((value: T) => string);
          error: string | ((error: unknown) => string);
        },
      ): Promise<T> => {
        const id = genToastId();
        custom({ id, variant: "loading", title: msgs.loading, duration: Infinity });
        try {
          const value = await promise;
          const title =
            typeof msgs.success === "function" ? msgs.success(value) : msgs.success;
          custom({ id, variant: "success", title });
          return value;
        } catch (err) {
          const title =
            typeof msgs.error === "function" ? msgs.error(err) : msgs.error;
          custom({ id, variant: "error", title });
          throw err;
        }
      },
      /** A caller re-invokes this with the same `id` (via
       * `options.id`) to push new `value`/callback updates onto an
       * already-visible progress card — a normal same-id `toast.custom`
       * update on both platforms.
       *
       * Defaults `duration: Infinity` (an in-flight operation has no
       * business auto-dismissing on a timer, paused or not — see
       * `render`'s own doc comment on why this has to be the toast's
       * duration from creation, not something toggled later) and
       * `dismissible: false` (swipe/close-button dismissal is blocked
       * while the transfer is still in progress — the only way out is the
       * card's own Cancel button, which calls `onPromiseCancelled` and
       * `toast.dismiss(id)` explicitly). Both are still caller-overridable
       * — spread after the defaults. Once the caller transitions this id
       * to `.success()`/`.error()` (a separate, non-progress-variant
       * call), normal duration/dismissible behavior applies again. */
      progress: (title: string, options: ToastProgressOptions) => {
        const id = options.id ?? genToastId();
        custom({
          id,
          variant: "progress",
          title,
          duration: Infinity,
          dismissible: false,
          ...options,
          progress: {
            value: options.value,
            onPromisePaused: options.onPromisePaused,
            onPromiseResumed: options.onPromiseResumed,
            onPromiseCancelled: options.onPromiseCancelled,
          },
        });
        return id;
      },
    },
  );
}
