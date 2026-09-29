/** Mirrors `modules/orders/models.Drug` exactly. */
export interface Drug {
  id: string;
  concept_id: number;
  generic_name: string;
  strength?: string;
  dosage_form?: string;
  therapeutic_class?: string;
  schedule_class?: string;
  is_controlled: boolean;
  is_active: boolean;
}

/** Mirrors `modules/orders/models.DrugOrder` — full field set, captured in
 * full at creation time so a future pharmacy screen has everything it
 * needs to dispense against. */
export interface DrugOrder {
  id: number;
  drug_id?: string;
  drug_non_coded?: string;
  dose?: number;
  dose_unit_concept_id?: number;
  dose_route_concept_id?: number;
  frequency?: string;
  duration?: number;
  duration_units?: number;
  quantity?: number;
  quantity_units?: number;
  num_refills?: number;
  as_needed: boolean;
  dosing_instructions?: string;
}

/** Mirrors `modules/orders/models.Orderable` — the department-scoped
 * service/billing catalog entry. */
export interface Orderable {
  id: number;
  concept_id: number;
  department_id: number;
  code: string;
  price: number;
  quantity: number;
  is_panel: boolean;
  is_active: boolean;
  created_at: string;
  updated_at?: string;
  retired: boolean;
}

/** Mirrors `modules/orders/models.Order` — `drug_order` is only present
 * when `GetOrder` (not `ListOrders`) resolved a matching drug_orders row;
 * orders are static once created, so a detail screen fetches this in full
 * upfront. */
export interface Order {
  id: number;
  orderable_id?: number;
  concept_id: number;
  department_id: number;
  patient_id: string;
  encounter_id: number;
  order_group_id?: number;
  orderer_staff_id: string;
  order_number?: string;
  care_setting: string;
  priority: string;
  status: string;
  payment_status: string;
  unit_price?: number;
  instructions?: string;
  order_reason_concept_id?: number;
  fulfilling_encounter_id?: number;
  fulfilled_by?: string;
  date_activated: string;
  scheduled_date?: string;
  date_fulfilled?: string;
  date_stopped?: string;
  previous_order_id?: number;
  created_at: string;
  voided: boolean;
  voided_by?: string;
  date_voided?: string;
  void_reason?: string;
  drug_order?: DrugOrder;
}

/** POST /orders body — mirrors `models.CreateDrugOrderRequest`. Every field
 * captured at creation time (per the same "pharmacy has an easy time
 * later" reasoning as the backend request type it mirrors). */
export interface CreateDrugOrderRequest {
  drug_id?: string;
  drug_non_coded?: string;
  dose?: number;
  dose_unit_concept_id?: number;
  dose_route_concept_id?: number;
  frequency?: string;
  duration?: number;
  duration_units?: number;
  quantity?: number;
  quantity_units?: number;
  num_refills?: number;
  as_needed?: boolean;
  dosing_instructions?: string;
}

/** POST /orders body — mirrors `models.CreateOrderRequest`. */
export interface CreateOrderRequest {
  patient_id: string;
  encounter_id: number;
  orderable_id?: number;
  concept_id?: number;
  department_id: number;
  care_setting?: string;
  priority?: string;
  instructions?: string;
  order_reason_concept_id?: number;
  scheduled_date?: string;
  drug_order?: CreateDrugOrderRequest;
}

/** PUT /orders/:id body — mirrors `models.UpdateOrderRequest`
 * (PATCH-style). */
export interface UpdateOrderRequest {
  status?: string;
  instructions?: string;
  date_fulfilled?: string;
}
