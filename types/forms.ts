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

/** Carries the draft on *both* branches — unlike a plain Result<T>, a
 * failed step can still have partially succeeded (see
 * saveAdditionalInfo's own "continue past partial failures, persist
 * whatever succeeded" pattern) and the host needs that partial draft to
 * persist it either way. */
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
  /**
   * This step's backend call(s). `setDraft` lets a multi-call step persist
   * intermediate progress before a later call in the same step fails
   * (mirrors saveVisitAndQueue's own multiple setDraft calls) — the
   * *returned* draft is what the host persists unconditionally afterward.
   * Must never write `draft.step`/`draft.savedStep` itself — that stays a
   * host-only concern.
   */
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
   * GlobalFormSheetHost through components/ui/bottom-sheet/'s own
   * mobile-sheet/desktop-drawer split. More modes added later as needed. */
  presentation?: "screen" | "sheet";
  /** A function of context, not a static value — a form seeded from a
   * route param (e.g. an existing patientId) needs this; patients.register
   * always opens with `{}` and ignores it. */
  initialDraft: (context: FormContext) => TDraft;
  steps: FormStep<TDraft>[];
  /** Called once the last step's save() succeeds, with the *locally
   * captured* final draft (never by re-reading hook state after
   * discard(), which resets it back to initialDraft). Optional — omitted
   * means "just dismiss" (router.back()), the right default for a simple
   * single-step form; a multi-step form typically provides its own (e.g.
   * router.replace to wherever finishing should land). */
  onComplete?: (draft: TDraft, context: FormContext) => void;
  /** e.g. "Outpatient Encounter" — header subtitle. */
  describeContext?: (context: FormContext) => string;
}
