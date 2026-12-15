import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { Avatar } from "@/components/ui/avatar";
import { DetailHero } from "@/components/ui/detail-hero";
import { DynamicForm, type FieldConfig } from "@/components/ui/dynamic-form";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";
import { fullName } from "@/lib/format";
import { useBillingStore } from "@/store/billing-store";
import { usePatientsStore } from "@/store/patients-store";
import type { BillWithItems } from "@/types/billing";
import type { Patient } from "@/types/patients";

/** What's still owed on a bill — never negative. */
export function billBalance(bill: BillWithItems): number {
  return Math.max(0, bill.total_amount - bill.paid_amount - bill.waived_amount);
}

/** Loads a bill and the patient it's for (the hero's identity); `reload`
 * refetches the bill. `notFound` once the bill request fails. */
export function useBill(billId: number | null) {
  const getBill = useBillingStore((s) => s.getBill);
  const getPatient = usePatientsStore((s) => s.getPatient);
  const [bill, setBill] = useState<BillWithItems | null>(null);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [notFound, setNotFound] = useState(false);

  const reload = useCallback(
    () =>
      billId == null
        ? Promise.resolve()
        : getBill(billId).then((res) => {
            if (res.ok) setBill(res.data);
            else setNotFound(true);
          }),
    [billId, getBill],
  );

  useEffect(() => {
    if (billId == null) return;
    getBill(billId).then((res) => {
      if (res.ok) setBill(res.data);
      else setNotFound(true);
    });
  }, [billId, getBill]);

  const patientId = bill?.patient_id;
  useEffect(() => {
    if (!patientId) return;
    void getPatient(patientId).then((res) => {
      if (res.ok) setPatient(res.data);
    });
  }, [patientId, getPatient]);

  return { bill, patient, notFound, reload };
}

/**
 * BillView — one bill, Revolut-transaction style: the patient (avatar and
 * name, pressable into their record), the amount large, the date and the
 * status; then the bill's data as untitled read-only groups — totals,
 * items, details (the bill number lives here, copyable). Shared by the
 * bill's sheet page and its /billing/[id] screen, which only differ in the
 * chrome around it.
 */
export function BillView({
  bill,
  patient,
  onPatientPress,
}: {
  bill: BillWithItems;
  patient: Patient | null;
  onPatientPress?: () => void;
}) {
  const danger = useThemeColor("danger");
  const balance = billBalance(bill);
  const items = useMemo(() => bill.items.filter((i) => !i.voided), [bill.items]);
  const name = patient
    ? fullName(patient.person.given_name, patient.person.family_name)
    : undefined;

  const { fields, values } = useMemo(() => {
    const f: FieldConfig[] = [
      { key: "total_amount", label: "Total", format: "currency", section: "totals" },
      { key: "paid_amount", label: "Paid", format: "currency", section: "totals" },
      ...(bill.waived_amount > 0
        ? [{ key: "waived_amount", label: "Waived", format: "currency" as const, section: "totals" }]
        : []),
      {
        key: "balance",
        label: "Balance due",
        format: "currency",
        emphasis: true,
        section: "totals",
      },
      ...items.map<FieldConfig>((item) => ({
        key: `item_${item.id}`,
        label: item.description,
        format: "currency",
        section: "items",
        caption: [
          `${item.quantity} × ${item.unit_price.toLocaleString("en-US")}`,
          item.discount ? `− ${item.discount.toLocaleString("en-US")} discount` : null,
        ]
          .filter(Boolean)
          .join(" · "),
      })),
      { key: "bill_number", label: "Bill number", section: "details", copyable: true },
      { key: "visit_id", label: "Visit", section: "details" },
      { key: "created_at", label: "Created", format: "datetime", section: "details" },
      ...(bill.notes
        ? [{ key: "notes", label: "Notes", type: "textarea" as const, section: "details" }]
        : []),
    ];
    const v: Record<string, unknown> = {
      total_amount: bill.total_amount,
      paid_amount: bill.paid_amount,
      waived_amount: bill.waived_amount,
      balance,
      bill_number: bill.bill_number,
      visit_id: `#${bill.visit_id}`,
      created_at: bill.created_at,
      notes: bill.notes,
    };
    for (const item of items) v[`item_${item.id}`] = item.total;
    return { fields: f, values: v };
  }, [bill, items, balance]);

  return (
    <View className="gap-6 pb-4">
      <DetailHero
        media={
          <Avatar
            given={patient?.person.given_name}
            family={patient?.person.family_name}
            photoUrl={patient?.person.photo_url}
            size={72}
            variant="people"
          />
        }
        title={name}
        onTitlePress={onPatientPress}
        amount={bill.total_amount}
        caption={new Date(bill.created_at).toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })}
        status={bill.status}
      />

      {bill.voided ? (
        <View className="flex-row items-start gap-3 rounded-3xl bg-danger-soft px-4 py-3 border-continuous">
          <IconSymbol name="xmark.octagon.fill" size={18} color={danger} />
          <View className="flex-1 gap-0.5">
            <Text className="text-sm font-semibold text-foreground">
              This bill was voided
            </Text>
            {bill.void_reason ? (
              <Text className="text-sm text-muted-foreground">
                {bill.void_reason}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}

      <DynamicForm fields={fields} values={values} readOnly />
    </View>
  );
}
