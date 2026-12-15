import { useEffect, useState } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { FullScreenLoader } from "@/components/shared/full-screen-loader";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type {
  FormContext,
  FormDefinition,
  FormDraft,
  Result,
} from "@/types/forms";

interface SingleStepFormOptions<TValues extends FormValues> {
  id: string;
  version: number;
  label: string;
  /** Async since a real form's field list is discovered live (e.g. a
   * concept-set API call), not static. */
  resolveFields: (context: FormContext) => Promise<FieldConfig[]>;
  submit: (values: TValues, context: FormContext) => Promise<Result<unknown>>;
  describeContext?: (context: FormContext) => string;
  /** "screen" (default) or "sheet" — see FormDefinition's own doc comment. */
  presentation?: "screen" | "sheet";
  /** Prefill — an edit form reads the record it was opened for (by an id
   * in `context`) out of its store. Synchronous, like `initialDraft`. */
  initialValues?: (context: FormContext) => Partial<TValues>;
}

interface SingleStepDraft extends FormDraft, FormValues {}

/**
 * The adapter that keeps the simple case simple — a form whose field list
 * is only known at runtime (e.g. vitals, discovered from GET
 * /concepts/sets/.../members) and doesn't need a bespoke Fields component
 * builds a one-step FormDefinition through here instead of hand-writing
 * one. Most forms should use this, not construct a FormDefinition
 * directly — reach for that only when a form has more than one step or
 * needs custom per-step rendering (see lib/forms/patients/register.ts).
 */
export function singleStepForm<TValues extends FormValues>(
  opts: SingleStepFormOptions<TValues>,
): FormDefinition<SingleStepDraft> {
  function Fields({
    draft,
    setDraft,
    context,
  }: {
    draft: SingleStepDraft;
    setDraft: (next: SingleStepDraft) => void;
    context: FormContext;
  }) {
    const [fields, setFields] = useState<FieldConfig[] | null>(null);

    useEffect(() => {
      let cancelled = false;
      opts.resolveFields(context).then((resolved) => {
        if (!cancelled) setFields(resolved);
      });
      return () => {
        cancelled = true;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [context]);

    if (!fields) return <FullScreenLoader />;
    return (
      <FormBody
        fields={fields}
        values={draft}
        onFieldChange={(key, value) => setDraft({ ...draft, [key]: value })}
      />
    );
  }

  return {
    id: opts.id,
    version: opts.version,
    label: opts.label,
    presentation: opts.presentation,
    describeContext: opts.describeContext,
    initialDraft: (context) =>
      ({ step: 0, savedStep: -1, ...opts.initialValues?.(context) }) as SingleStepDraft,
    steps: [
      {
        id: "fields",
        label: opts.label,
        Fields,
        save: async (draft, _setDraft, context) => {
          const { step: _step, savedStep: _savedStep, ...values } = draft;
          const result = await opts.submit(values as TValues, context);
          return result.ok
            ? { ok: true, draft }
            : { ok: false, draft, error: result.error };
        },
      },
    ],
    // onComplete omitted — the host's default (dismiss) is exactly right
    // for a simple form.
  };
}
