import { useMemo } from "react";
import { Alert } from "react-native";
import { FormBody } from "@/components/forms/form-renderer";
import { registerForm } from "@/lib/forms/registry";
import { enumOptions } from "@/lib/forms";
import { toast } from "@/components/ui/toast";
import { useReferenceStore } from "@/store/reference-store";
import { useOrdersStore } from "@/store/orders-store";
import { useInventoryStore } from "@/store/inventory-store";
import { useVisitsStore } from "@/store/visits-store";
import { searchOrderables } from "@/lib/forms/inventory/orderable-search";
import { searchDrugs } from "@/lib/forms/inventory/drug-search";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { FormDefinition, FormDraft } from "@/types/forms";
import type { CreateOrderRequest } from "@/types/orders";

/** Promise-wraps Alert.alert's two-button confirm — same callback shape
 * `orders-tab.tsx`'s void-order confirm already uses, just awaited instead
 * of fire-and-forget, since `save()` needs to block on the user's choice
 * before (not) calling createOrder. */
function confirmAsync(title: string, message: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: "Proceed anyway", style: "destructive", onPress: () => resolve(true) },
    ]);
  });
}

interface CreateOrderValues extends FormValues {
  orderable_id: string;
  orderable_name: string;
  department_id: string;
  care_setting: string;
  priority: string;
  instructions: string;
  is_drug_order: boolean;
  drug_id: string;
  drug_name: string;
  drug_non_coded: string;
  dose: string;
  frequency: string;
  duration: string;
  quantity: string;
  num_refills: string;
  as_needed: boolean;
  dosing_instructions: string;
  /** Stashed from whichever of orderable_id/drug_id resolved to a linked
   * inventory item (never rendered as a field) — read by save()'s
   * stock/equipment-status confirm, never sent to the server. Empty
   * stock_item_id means "no linked item to check against". */
  stock_item_id: string;
  stock_quantity: string;
  stock_is_active: boolean;
  stock_retired: boolean;
  /** Each selection's own concept_id (never rendered as a field) — orders
   * requires a concept_id of its own (NOT NULL + FK to concepts), and
   * neither the orderable nor the drug async-selects return more than
   * {value, label}, so onSelect below fetches the full record once to
   * capture it. save() reads whichever of these is actually populated. */
  orderable_concept_id: string;
  drug_concept_id: string;
}

interface CreateOrderDraft extends FormDraft, CreateOrderValues {}

function Fields({
  draft,
  setDraft,
}: {
  draft: CreateOrderDraft;
  setDraft: (next: CreateOrderDraft) => void;
}) {
  const enums = useReferenceStore((s) => s.enums);
  const departments = useReferenceStore((s) => s.departments);

  const fields: FieldConfig[] = useMemo(() => {
    // Asked first — it changes what the next field even means: a plain
    // order's orderable_id is the primary (required) selection, while a
    // drug order's is an optional billing-code link alongside the drug
    // itself (see the conditional label/placeholder/required below).
    const base: FieldConfig[] = [
      {
        key: "is_drug_order",
        label: "This is a drug order",
        type: "boolean",
      },
      {
        key: "orderable_id",
        label: draft.is_drug_order
          ? "Linked service / billing code (optional)"
          : "Service / test",
        type: "async-select",
        half: false,
        required: !draft.is_drug_order,
        placeholder: draft.is_drug_order
          ? "Optional — link a billable service…"
          : "Search the service catalog…",
        onSearch: searchOrderables,
        selectedLabel: draft.orderable_name,
        onSelect: (value, label) => {
          setDraft({
            ...draft,
            orderable_id: value,
            orderable_name: label,
            orderable_concept_id: "",
            stock_item_id: "",
            stock_quantity: "",
            stock_is_active: true,
            stock_retired: false,
          });
          if (!value) return;
          useInventoryStore
            .getState()
            .getOrderable(Number(value))
            .then((res) => {
              if (!res.ok) return;
              const orderableConceptId = String(res.data.concept_id);
              if (!res.data.inventory_item_id) {
                setDraft({
                  ...draft,
                  orderable_id: value,
                  orderable_name: label,
                  orderable_concept_id: orderableConceptId,
                });
                return;
              }
              useInventoryStore
                .getState()
                .getInventoryItem(res.data.inventory_item_id)
                .then((itemRes) => {
                  setDraft({
                    ...draft,
                    orderable_id: value,
                    orderable_name: label,
                    orderable_concept_id: orderableConceptId,
                    stock_item_id: itemRes.ok ? itemRes.data.id : "",
                    stock_quantity: itemRes.ok
                      ? String(itemRes.data.current_quantity)
                      : "",
                    stock_is_active: itemRes.ok ? itemRes.data.is_active : true,
                    stock_retired: itemRes.ok ? itemRes.data.retired : false,
                  });
                });
            });
        },
      },
      {
        key: "department_id",
        label: "Department",
        type: "select",
        half: false,
        placeholder: "Select…",
        options: departments.map((d) => ({
          label: d.name,
          value: String(d.id),
        })),
      },
      {
        key: "care_setting",
        label: "Care setting",
        type: "select",
        half: false,
        placeholder: "Outpatient (default)",
        options: enumOptions(enums.care_setting ?? []),
      },
      {
        key: "priority",
        label: "Priority",
        type: "select",
        half: false,
        placeholder: "Not urgent (default)",
        options: enumOptions(enums.triage_priority ?? []),
      },
      {
        key: "instructions",
        label: "Instructions",
        type: "textarea",
        placeholder: "Notes for whoever fulfils this order",
      },
    ];

    if (!draft.is_drug_order) return base;

    // Full drug_orders field set (Decision 8: captured in full now, not a
    // minimal subset, so a future pharmacy screen has everything it needs
    // to dispense against). dose_unit/dose_route/duration_units/
    // quantity_units are deliberately NOT surfaced here — each is a
    // concept-id column and this pass has no verified concept-class
    // taxonomy to scope an async-select to (unlike Condition/Diagnosis,
    // which resolveConceptClassId("Diagnosis") already covers) — free text
    // in frequency/dosing_instructions carries that detail for now rather
    // than risk submitting a wrong/guessed concept id.
    return [
      ...base,
      {
        key: "drug_id",
        label: "Drug",
        type: "async-select",
        half: false,
        placeholder: "Search drugs…",
        onSearch: searchDrugs,
        selectedLabel: draft.drug_name,
        onSelect: (value, label) => {
          setDraft({
            ...draft,
            drug_id: value,
            drug_name: label,
            drug_non_coded: "",
            drug_concept_id: "",
            stock_item_id: "",
            stock_quantity: "",
            stock_is_active: true,
            stock_retired: false,
          });
          if (!value) return;
          Promise.all([
            useInventoryStore.getState().getDrug(value),
            useInventoryStore
              .getState()
              .fetchInventoryItems({ drug_id: value, category: "drug", per_page: 1 }),
          ]).then(([drugRes, itemsRes]) => {
            const item = itemsRes.ok ? itemsRes.data.data[0] : undefined;
            setDraft({
              ...draft,
              drug_id: value,
              drug_name: label,
              drug_non_coded: "",
              drug_concept_id: drugRes.ok ? String(drugRes.data.concept_id) : "",
              stock_item_id: item?.id ?? "",
              stock_quantity: item ? String(item.current_quantity) : "",
              stock_is_active: item ? item.is_active : true,
              stock_retired: item ? item.retired : false,
            });
          });
        },
      },
      {
        key: "drug_non_coded",
        label: "Or specify drug",
        half: false,
        placeholder: "Not listed? Type it here",
        disabled: !!draft.drug_id,
      },
      {
        key: "dose",
        label: "Dose",
        type: "number",
        half: false,
        unit: "e.g. 500mg",
      },
      {
        key: "frequency",
        label: "Frequency",
        half: false,
        placeholder: "e.g. TDS, BD",
      },
      {
        key: "duration",
        label: "Duration (days)",
        type: "number",
        half: false,
      },
      {
        key: "quantity",
        label: "Quantity to dispense",
        type: "number",
        half: false,
      },
      { key: "num_refills", label: "Refills", type: "number", half: false },
      {
        key: "as_needed",
        label: "As needed (PRN)",
        type: "boolean",
        half: false,
      },
      {
        key: "dosing_instructions",
        label: "Dosing instructions",
        type: "textarea",
        placeholder: "e.g. Take one tablet three times daily after meals",
      },
    ];
  }, [enums, departments, draft, setDraft]);

  return (
    <FormBody
      fields={fields}
      values={draft}
      onFieldChange={(key, value) => setDraft({ ...draft, [key]: value })}
    />
  );
}

function validate(draft: CreateOrderDraft): string | null {
  if (!draft.department_id) {
    return "Select a department.";
  }
  if (!draft.is_drug_order) {
    if (!draft.orderable_id) {
      return "Search for and select a service or test.";
    }
    return null;
  }
  if (!draft.drug_id && !draft.drug_non_coded.trim()) {
    return "Search for a drug or specify one.";
  }
  // A free-text (non-coded) drug has no catalog concept of its own — orders
  // requires one, so it has to come from a linked billable service instead.
  // A cataloged drug (drug_id set) always supplies its own.
  if (!draft.drug_id && !draft.orderable_id) {
    return "A non-coded drug needs a linked service/billing code too (it has no catalog concept of its own).";
  }
  return null;
}

const createOrderForm: FormDefinition<CreateOrderDraft> = {
  id: "orders.create-order",
  version: 1,
  label: "New Order",
  presentation: "sheet",
  initialDraft: (context) =>
    ({
      step: 0,
      savedStep: -1,
      orderable_id: "",
      orderable_name: "",
      department_id: context.departmentId ?? "",
      care_setting: "",
      priority: "",
      instructions: "",
      is_drug_order: false,
      drug_id: "",
      drug_name: "",
      drug_non_coded: "",
      dose: "",
      frequency: "",
      duration: "",
      quantity: "",
      num_refills: "",
      as_needed: false,
      dosing_instructions: "",
      stock_item_id: "",
      stock_quantity: "",
      stock_is_active: true,
      stock_retired: false,
      orderable_concept_id: "",
      drug_concept_id: "",
    }) as CreateOrderDraft,
  steps: [
    {
      id: "fields",
      label: "New Order",
      Fields,
      validate,
      save: async (draft, _setDraft, context) => {
        const patientId = context.patientId;
        const visitId = Number(context.visitId);
        if (!patientId || !visitId) {
          return {
            ok: false,
            draft,
            error: "Patient/visit not found — go back and try again.",
          };
        }

        // orders.CreateOrderRequest requires a real encounter_id. Rather
        // than a second "start an encounter" step (record-diagnosis's own
        // pattern, which suits a fresh clinical note), this form reuses the
        // visit's most recent non-voided encounter — orders are typically
        // placed against the encounter already under way — and only
        // creates a new one if none exists yet.
        const encRes = await useVisitsStore
          .getState()
          .fetchEncounters({
            visit_id: visitId,
            per_page: 1,
            sort: "encounter_datetime",
            order: "desc",
          });
        let encounterId = encRes.ok ? encRes.data.data[0]?.id : undefined;
        if (!encounterId) {
          const created = await useVisitsStore
            .getState()
            .createEncounter(visitId, {
              encounter_type_id: 0,
              chief_complaint: "",
              summary: "",
            });
          if (!created.ok) {
            toast.error("Couldn't start an encounter for this order", {
              description: created.error,
              duration: 8000,
            });
            return { ok: false, draft, error: created.error };
          }
          encounterId = created.data.id;
        }

        const departmentId = Number(draft.department_id) || 0;
        // A cataloged drug's own concept_id wins when present (it's the
        // more specific classification); otherwise falls back to the
        // linked orderable's — validate() guarantees at least one of these
        // is populated for whichever combination the clinician submitted.
        const conceptId =
          draft.drug_id && draft.drug_concept_id
            ? Number(draft.drug_concept_id)
            : Number(draft.orderable_concept_id);
        const body: CreateOrderRequest = {
          patient_id: patientId,
          encounter_id: encounterId,
          orderable_id: Number(draft.orderable_id) || undefined,
          concept_id: conceptId,
          department_id: departmentId,
          care_setting: draft.care_setting || undefined,
          priority: draft.priority || undefined,
          instructions: draft.instructions.trim() || undefined,
          drug_order: draft.is_drug_order
            ? {
                drug_id: draft.drug_id || undefined,
                drug_non_coded: draft.drug_id
                  ? undefined
                  : draft.drug_non_coded.trim() || undefined,
                dose: draft.dose ? Number(draft.dose) : undefined,
                frequency: draft.frequency.trim() || undefined,
                duration: draft.duration ? Number(draft.duration) : undefined,
                quantity: draft.quantity ? Number(draft.quantity) : undefined,
                num_refills: draft.num_refills
                  ? Number(draft.num_refills)
                  : undefined,
                as_needed: draft.as_needed,
                dosing_instructions:
                  draft.dosing_instructions.trim() || undefined,
              }
            : undefined,
        };

        // Informational stock/equipment-status check — never blocks the
        // order outright (an expected backorder is a normal day-to-day
        // occurrence), just confirms the clinician saw it. Only runs when
        // an onSelect above actually resolved a linked inventory item.
        if (draft.stock_item_id) {
          const requestedQuantity =
            draft.is_drug_order && draft.quantity ? Number(draft.quantity) : undefined;
          const currentQuantity = Number(draft.stock_quantity);
          const overStock =
            requestedQuantity != null && requestedQuantity > currentQuantity;
          const inactiveEquipment = !draft.stock_is_active || draft.stock_retired;
          if (overStock || inactiveEquipment) {
            const messages: string[] = [];
            if (overStock) {
              messages.push(
                `Only ${currentQuantity} unit(s) in stock (requested ${requestedQuantity}).`,
              );
            }
            if (inactiveEquipment) {
              messages.push("The linked equipment/item is not currently active.");
            }
            const proceed = await confirmAsync(
              "Stock warning",
              messages.join("\n\n"),
            );
            if (!proceed) {
              return { ok: false, draft, error: "Order not submitted." };
            }
          }
        }

        const res = await useOrdersStore.getState().createOrder(body);
        if (!res.ok) {
          toast.error("Couldn't create the order", {
            description: res.error,
            duration: 8000,
          });
          return { ok: false, draft, error: res.error };
        }
        return { ok: true, draft };
      },
    },
  ],
  // onComplete omitted — the host's default (dismiss) is exactly right for
  // a simple single-step form.
};

registerForm(createOrderForm);
