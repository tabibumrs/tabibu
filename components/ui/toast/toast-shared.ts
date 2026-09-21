import type { ToastCardProps, ToastOptions, ToastProgressOptions } from "./types";

let counter = 1;
/** Native's `toast.custom(jsx, data)` doesn't auto-generate an id like
 * web's render-prop form does — every toast needs one so `.promise()`/
 * `.progress()` can re-invoke `custom` with the same id to update it. */
export function genToastId(): string {
  return `t-${counter++}`;
}

export type CustomToastFn = (props: ToastCardProps) => string | number;

/**
 * Builds the `toast(...)`/`.success()`/.../`.promise()`/`.progress()` API
 * from one platform-specific `custom` primitive, so the promise/progress
 * orchestration (identical on both platforms — see types.ts) isn't
 * duplicated per platform.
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
    // `duration` passes through untouched — forcing content toasts'
    // library timer to Infinity happens per-platform in each `custom()`
    // instead, since this value is what drives ToastCardContent's own
    // self-managed auto-dismiss timer.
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
      /** Re-invoke with the same `id` to push updates onto an
       * already-visible progress card. Defaults `duration: Infinity` (an
       * in-flight operation shouldn't auto-dismiss) and `dismissible:
       * false` (only the card's own Cancel button can exit); both are
       * caller-overridable. Normal behavior resumes once the caller
       * transitions this id to `.success()`/`.error()`. */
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
