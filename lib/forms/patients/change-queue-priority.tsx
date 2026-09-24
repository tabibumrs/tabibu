import { useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { FormBody } from "@/components/forms/form-renderer";
import { FullScreenLoader } from "@/components/shared/full-screen-loader";
import { registerForm } from "@/lib/forms/registry";
import { enumOptions } from "@/lib/forms";
import { toast } from "@/components/ui/toast";
import { useReferenceStore } from "@/store/reference-store";
import { usePatientsStore } from "@/store/patients-store";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { FormContext, FormDefinition, FormDraft } from "@/types/forms";
import type { PatientQueueEntry } from "@/types/patients";
import type { Priority } from "@/types/enums";

interface ChangePriorityValues extends FormValues {
  priority: string;
}

/** queueId is resolved on mount (see Fields below), not user-editable —
 * bookkeeping carried on the draft so `save` can reach it, same pattern as
 * the registration wizard's own `id: number | null` sub-resource fields. */
interface ChangePriorityDraft extends FormDraft, ChangePriorityValues {
  queueId: number | null;
}

function Fields({
  draft,
  setDraft,
  context,
}: {
  draft: ChangePriorityDraft;
  setDraft: (next: ChangePriorityDraft) => void;
  context: FormContext;
}) {
  const enums = useReferenceStore((s) => s.enums);
  // undefined = still resolving, null = confirmed no active entry, else found.
  const [entry, setEntry] = useState<PatientQueueEntry | null | undefined>(
    undefined,
  );

  useEffect(() => {
    let cancelled = false;
    const visitId = context.visitId ? Number(context.visitId) : 0;
    if (!visitId) {
      setEntry(null);
      return;
    }
    usePatientsStore
      .getState()
      .fetchQueue({
        visit_id: visitId,
        per_page: 1,
        sort: "created_at",
        order: "desc",
      })
      .then((res) => {
        if (cancelled) return;
        const found = res.ok ? (res.data.data[0] ?? null) : null;
        setEntry(found);
        if (found) {
          setDraft({ ...draft, priority: found.priority, queueId: found.id });
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [context.visitId]);

  const fields: FieldConfig[] = useMemo(
    () => [
      {
        key: "priority",
        label: "Priority",
        type: "select",
        required: true,
        options: enumOptions(enums.triage_priority ?? []),
      },
    ],
    [enums],
  );

  if (entry === undefined) return <FullScreenLoader />;
  if (entry === null) {
    return (
      <View className="rounded-2xl bg-card p-4">
        <Text className="text-sm text-muted-foreground">
          No active queue entry for this visit.
        </Text>
      </View>
    );
  }

  return (
    <FormBody
      fields={fields}
      values={draft}
      onFieldChange={(key, value) => setDraft({ ...draft, [key]: value })}
    />
  );
}

const changeQueuePriorityForm: FormDefinition<ChangePriorityDraft> = {
  id: "patients.change-queue-priority",
  version: 1,
  label: "Change Priority",
  presentation: "sheet",
  initialDraft: () =>
    ({ step: 0, savedStep: -1, priority: "", queueId: null }) as ChangePriorityDraft,
  steps: [
    {
      id: "fields",
      label: "Change Priority",
      Fields,
      save: async (draft, _setDraft, context) => {
        const patientId = context.patientId;
        if (!patientId || !draft.queueId) {
          return {
            ok: false,
            draft,
            error: "No active queue entry for this visit.",
          };
        }

        const res = await usePatientsStore
          .getState()
          .updateQueueEntry(patientId, draft.queueId, {
            priority: draft.priority as Priority,
          });
        if (!res.ok) {
          toast.error("Couldn't change the priority", {
            description: res.error,
            duration: 8000,
          });
          return { ok: false, draft, error: res.error };
        }
        return { ok: true, draft };
      },
    },
  ],
};

registerForm(changeQueuePriorityForm);
