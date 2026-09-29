import { useMemo } from "react";
import { FormBody } from "@/components/forms/form-renderer";
import { registerForm } from "@/lib/forms/registry";
import { enumOptions } from "@/lib/forms";
import { toast } from "@/components/ui/toast";
import { useReferenceStore } from "@/store/reference-store";
import { useOrdersStore } from "@/store/orders-store";
import { useVisitsStore } from "@/store/visits-store";
import { searchOrderables } from "./orderable-search";
import { searchDrugs } from "./drug-search";
import type { FieldConfig, FormValues } from "@/components/ui/dynamic-form";
import type { FormDefinition, FormDraft } from "@/types/forms";
import type { CreateOrderRequest } from "@/types/orders";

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
    const base: FieldConfig[] = [
      {
        key: "orderable_id",
        label: "Service / test",
        type: "async-select",
        half: false,
        placeholder: "Search the service catalog…",
        onSearch: searchOrderables,
        selectedLabel: draft.orderable_name,
        onSelect: (value, label) =>
          setDraft({ ...draft, orderable_id: value, orderable_name: label }),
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
      {
        key: "is_drug_order",
        label: "This is a drug order",
        type: "boolean",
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
        onSelect: (value, label) =>
          setDraft({
            ...draft,
            drug_id: value,
            drug_name: label,
            drug_non_coded: "",
          }),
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
  if (!draft.orderable_id) {
    return "Search for and select a service or test.";
  }
  if (!draft.department_id) {
    return "Select a department.";
  }
  if (draft.is_drug_order && !draft.drug_id && !draft.drug_non_coded.trim()) {
    return "Search for a drug or specify one.";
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
        const body: CreateOrderRequest = {
          patient_id: patientId,
          encounter_id: encounterId,
          orderable_id: Number(draft.orderable_id) || undefined,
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
