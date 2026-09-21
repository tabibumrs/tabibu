import type { ComponentType } from "react";

export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

/** Always strings — round-trips through router params (see
 * screen-filter-sheet.tsx's own String()-coercion convention). */
export interface FormContext extends Record<string, string | undefined> {}

/** Every registered form's draft carries these two fields, whether it has
 * one step or many — persisted inside the same useDraft object, so
 * resuming after an app restart resumes at the same step. A single-step
 * form's draft simply stays at step:0. */
export interface FormDraft {
  step: number;
  savedStep: number;
}

/** Carries the draft on *both* branches — unlike a plain Result<T> — since
 * a failed step can still have partially succeeded, and the host needs
 * that partial draft persisted either way. */
export type StepResult<TDraft> =
  | { ok: true; draft: TDraft }
  | { ok: false; draft: TDraft; error: string };

export interface FormStep<TDraft extends FormDraft> {
  id: string;
  label: string;
  /** A real component (not a plain function) so it can call hooks
   * (reference-store data, etc.). A single-step form built via
   * lib/forms/single-step-form.ts gets one auto-generated here — most
   * forms should use that helper rather than hand-writing this. */
  Fields: ComponentType<{
    draft: TDraft;
    setDraft: (next: TDraft) => void;
    context: FormContext;
  }>;
  /** Synchronous required/format checks, no hooks. Returns an error
   * message, or null if valid. */
  validate?: (draft: TDraft) => string | null;
  /** This step's backend call(s). `setDraft` lets a multi-call step persist
   * intermediate progress if a later call fails (see saveVisitAndQueue);
   * the *returned* draft is what the host persists. Must never set
   * `draft.step`/`savedStep` — host-only. */
  save: (
    draft: TDraft,
    setDraft: (next: TDraft) => void,
    context: FormContext,
  ) => Promise<StepResult<TDraft>>;
}

export interface FormDefinition<TDraft extends FormDraft = FormDraft> {
  id: string;
  version: number;
  label: string;
  /** "screen" (default) navigates to /new-form as a modal. "sheet" never
   * routes — triggered via ui-store's activeFormSheet, rendered by
   * GlobalFormSheetHost's mobile-sheet/desktop-drawer split. */
  presentation?: "screen" | "sheet";
  /** A function of context, not a static value — a form seeded from a
   * route param (e.g. an existing patientId) needs this; patients.register
   * always opens with `{}` and ignores it. */
  initialDraft: (context: FormContext) => TDraft;
  steps: FormStep<TDraft>[];
  /** Called with the *locally captured* final draft (never by re-reading
   * hook state after discard(), which resets to initialDraft). Omitted
   * means "just dismiss" (router.back()) — the default for a single-step
   * form. */
  onComplete?: (draft: TDraft, context: FormContext) => void;
  /** e.g. "Outpatient Encounter" — header subtitle. */
  describeContext?: (context: FormContext) => string;
}
