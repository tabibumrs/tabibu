// Drug/Orderable moved to types/inventory.ts — inventory now owns the full
// catalog (what exists, pricing, codes) as well as stock; orders references
// them only by id.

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
  /** Optionally narrows department_id to one of its stations —
   * unvalidated passthrough, same convention as visits.Encounter's own
   * station_id. No station-based routing logic reads this yet. */
  station_id?: number;
  drug_order?: DrugOrder;
  /** The linked inventory item's (via orderable_id, or the drug's own
   * linked item) current_quantity at the moment this order was created —
   * purely informational, set once by CreateOrder. Order creation is
   * never blocked by low/zero stock; this is what a form uses to decide
   * whether to warn the clinician before submitting. */
  available_stock_at_order?: number;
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
  station_id?: number;
  drug_order?: CreateDrugOrderRequest;
}

/** PUT /orders/:id body — mirrors `models.UpdateOrderRequest`
 * (PATCH-style). */
export interface UpdateOrderRequest {
  status?: string;
  instructions?: string;
  date_fulfilled?: string;
}
