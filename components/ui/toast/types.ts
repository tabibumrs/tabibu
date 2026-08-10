import type React from "react";

export type ToastVariant =
  | "default"
  | "success"
  | "error"
  | "warning"
  | "info"
  | "loading"
  | "progress";

export interface ToastAction {
  label: string;
  onClick: () => void;
  /** @default true — false makes the whole card pressable instead of
   * rendering a visible button (see ToastCard's own doc comment on when
   * this applies). */
  showButton?: boolean;
}

/** Resolution order: `url` (via Avatar, which already falls back to
 * initials on load failure) → `name` (initials only, no url) → `icon`
 * (a plain IconSymbol in the leading squircle). */
export interface ToastImage {
  url?: string;
  name?: string;
  /** SF Symbol name — cast at the IconSymbol call site, matching the
   * `as any` convention already used at every other IconSymbol call site
   * in this codebase (IconSymbolName itself isn't exported). */
  icon?: string;
}

export interface ToastOptions {
  id?: string | number;
  description?: string;
  duration?: number;
  /** @default true */
  showIcon?: boolean;
  /** Takes priority over the variant icon when present. */
  image?: ToastImage;
  /** A caller-supplied icon overrides both the variant icon and `image`.
   * SF Symbol name string, cast `as any` at the render site like every
   * other IconSymbol caller in this codebase. */
  icon?: string;
  /** @default false */
  date?: boolean;
  actions?: ToastAction[];
  /** sonner's own singular shape — kept for zero-diff compatibility with
   * the one existing call site (store/patients-store.ts) using it.
   * Normalized into `actions` internally alongside `cancel`. */
  action?: ToastAction;
  cancel?: ToastAction;
  /** Rich expandable content, revealed via the card's "Show More"/"Show
   * Less" toggle (see toast-card.tsx) — a function, not a plain node, so
   * it's only invoked (and its returned tree only mounted) once the user
   * actually expands the toast; collapsing unmounts it again. Lets a
   * content component defer its own data fetching to first-open instead
   * of toast-mount. When set, `actions` render in a separate segment
   * below the card instead of inline. */
  content?: (isOpen: boolean) => React.ReactNode;
  dismissible?: boolean;
  invert?: boolean;
  onDismiss?: (id: string | number) => void;
  onAutoClose?: (id: string | number) => void;
}

/** `toast.progress(...)`-only fields, layered on top of `ToastOptions`. */
export interface ToastProgressOptions extends ToastOptions {
  /** 0-100. */
  value: number;
  onPromisePaused?: () => void;
  onPromiseResumed?: () => void;
  onPromiseCancelled?: () => void;
}

/** Internal — the fully-normalized shape `ToastCard` actually renders
 * from, built by toast.ts/.web.ts/.native.ts's shared `renderToast`. */
export interface ToastCardProps extends ToastOptions {
  id: string | number;
  variant: ToastVariant;
  title: string;
  progress?: { value: number } & Pick<
    ToastProgressOptions,
    "onPromisePaused" | "onPromiseResumed" | "onPromiseCancelled"
  >;
}
