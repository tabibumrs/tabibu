import { useEffect, useMemo, useState } from "react";
import { Text } from "react-native";
import { FormBody } from "@/components/forms/form-renderer";
import { registerForm } from "@/lib/forms/registry";
import { toast } from "@/components/ui/toast";
import { useBillingStore } from "@/store/billing-store";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { SelectOption } from "@/components/ui/select";
import type { FormDefinition, FormDraft } from "@/types/forms";
import type { PaymentProvider } from "@/types/billing";

interface RecordPaymentValues extends FormValues {
  provider: string;
  amount: string;
  notes: string;
}

interface RecordPaymentDraft extends FormDraft, RecordPaymentValues {}

function Fields({
  draft,
  setDraft,
}: {
  draft: RecordPaymentDraft;
  setDraft: (next: RecordPaymentDraft) => void;
}) {
  const [providers, setProviders] = useState<PaymentProvider[]>([]);

  useEffect(() => {
    useBillingStore
      .getState()
      .fetchProviders()
      .then((res) => {
        if (res.ok) setProviders(res.data);
      });
  }, []);

  // Only cash is selectable this phase — the backend already accepts any
  // active provider (see modules/billing/repo/record_payment.go), but
  // there's no completion UX yet for a payment that never resolves, so the
  // UI stays honest about what's actually wired rather than offering a
  // dead end.
  const providerOptions: SelectOption[] = useMemo(
    () =>
      providers
        .filter((p) => p.provider_name === "cash" && p.is_active)
        .map((p) => ({ value: p.provider_name, label: p.display_name })),
    [providers],
  );
  const otherProviders = providers.filter((p) => p.provider_name !== "cash");

  const fields: FieldConfig[] = useMemo(
    () => [
      {
        key: "provider",
        label: "Payment method",
        type: "select",
        half: false,
        placeholder: "Select…",
        options: providerOptions,
      },
      {
        key: "amount",
        label: "Amount",
        type: "number",
        half: false,
        unit: "KES",
      },
      {
        key: "notes",
        label: "Notes",
        type: "textarea",
        placeholder: "Optional",
      },
    ],
    [providerOptions],
  );

  return (
    <>
      <FormBody
        fields={fields}
        values={draft}
        onFieldChange={(key, value) => setDraft({ ...draft, [key]: value })}
      />
      {otherProviders.length > 0 ? (
        <Text className="mt-2 text-xs text-muted-foreground">
          {otherProviders.map((p) => p.display_name).join(", ")} — coming soon,
          not yet configured.
        </Text>
      ) : null}
    </>
  );
}

function validate(draft: RecordPaymentDraft): string | null {
  if (!draft.provider) return "Select a payment method.";
  const amount = Number(draft.amount);
  if (!amount || amount <= 0) return "Enter an amount greater than zero.";
  return null;
}

const recordPaymentForm: FormDefinition<RecordPaymentDraft> = {
  id: "billing.record-payment",
  version: 1,
  label: "Record Payment",
  presentation: "sheet",
  initialDraft: (context) =>
    ({
      step: 0,
      savedStep: -1,
      provider: "cash",
      amount: context.amountDue ?? "",
      notes: "",
    }) as RecordPaymentDraft,
  steps: [
    {
      id: "fields",
      label: "Record Payment",
      Fields,
      validate,
      save: async (draft, _setDraft, context) => {
        const billId = Number(context.billId);
        if (!billId) {
          return {
            ok: false,
            draft,
            error: "Bill not found — go back and try again.",
          };
        }
        const res = await useBillingStore.getState().recordPayment(billId, {
          provider: draft.provider,
          amount: Number(draft.amount),
          notes: draft.notes.trim() || undefined,
        });
        if (!res.ok) {
          toast.error("Couldn't record the payment", {
            description: res.error,
            duration: 8000,
          });
          return { ok: false, draft, error: res.error };
        }
        if (res.data.payment) {
          toast.success("Payment recorded", {
            description: `KES ${draft.amount}`,
          });
        } else {
          toast("Payment initiated", {
            description: "Awaiting confirmation from the payment provider.",
          });
        }
        return { ok: true, draft };
      },
    },
  ],
};

registerForm(recordPaymentForm);
