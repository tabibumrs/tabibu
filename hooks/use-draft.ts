import { useCallback, useState } from "react";
import { useDraftsStore, type DraftEntryType } from "@/store/drafts-store";
import type { FormContext } from "@/types/forms";

interface UseDraftOptions<T> {
  /** e.g. "patients" — groups entries for a future "unsaved work" surface. */
  module: string;
  /** Stable key within the module — e.g. "registration", or an existing
   * record's own id for an "update" draft. */
  entryId: string;
  type: DraftEntryType;
  label: string;
  /** Secondary line shown in the Draft Inbox — e.g. a patient's name. See
   * DraftEntry.subtitle's own doc comment. */
  subtitle?: string;
  /** Route to navigate to in order to resume this draft, when presentation
   * is "screen". */
  screen: string;
  /** The form id + context needed to resume a "sheet"-presentation draft via
   * openFormSheet directly (a sheet form never has a route to push to). */
  formId: string;
  context: FormContext;
  presentation?: "screen" | "sheet";
  initial: T;
  /** Optional one-time fix-up applied to a resumed entry's data — e.g.
   * reviving a Date field that JSON round-tripped to a string. Only called
   * once, at mount, against whatever was persisted. */
  revive?: (data: T) => T;
}

interface UseDraftResult<T> {
  value: T;
  /** Updates local state and write-throughs to drafts-store in one call. */
  setValue: (next: T) => void;
  /** Clears the persisted entry and resets local state back to `initial`. */
  discard: () => void;
  /** True if an existing entry was found at mount (vs. falling back to `initial`). */
  isResumed: boolean;
}

/**
 * The screen-facing half of the generic drafts layer (see
 * store/drafts-store.ts) — a form screen calls this once instead of talking
 * to drafts-store directly, and gets back a `value`/`setValue` pair that
 * behaves like local state but survives an app restart or crashed tab.
 */
export function useDraft<T extends object>(
  opts: UseDraftOptions<T>,
): UseDraftResult<T> {
  const {
    module: moduleKey,
    entryId,
    type,
    label,
    subtitle,
    screen,
    formId,
    context,
    presentation,
    initial,
    revive,
  } = opts;

  const [state, setState] = useState(() => {
    const existing = useDraftsStore.getState().getEntry<T>(moduleKey, entryId);
    if (existing) {
      // Shallow-merge over `initial` rather than trusting the persisted
      // blob wholesale — the draft's own shape can gain new top-level
      // fields over time (it did, mid-build, for this exact form), and a
      // draft persisted under an older shape would otherwise resume with
      // those new fields simply `undefined` instead of their real default.
      const merged: T = { ...initial, ...existing.data };
      return {
        value: revive ? revive(merged) : merged,
        isResumed: true,
      };
    }
    return { value: initial, isResumed: false };
  });

  const setValue = useCallback(
    (next: T) => {
      setState((s) => ({ ...s, value: next }));
      useDraftsStore.getState().saveEntry<T>(moduleKey, {
        id: entryId,
        type,
        label,
        subtitle,
        screen,
        formId,
        context,
        presentation,
        data: next,
      });
    },
    [moduleKey, entryId, type, label, subtitle, screen, formId, context, presentation],
  );

  const discard = useCallback(() => {
    useDraftsStore.getState().discardEntry(moduleKey, entryId);
    setState((s) => ({ ...s, value: initial }));
  }, [moduleKey, entryId, initial]);

  return { value: state.value, setValue, discard, isResumed: state.isResumed };
}
