/** Mirrors `modules/inventory/models.InventoryItem`. */
export interface InventoryItem {
  id: string;
  department_id: number;
  concept_id?: number;
  drug_id?: string;
  item_name: string;
  item_code: string;
  unit_of_measure?: string;
  current_quantity: number;
  reorder_level?: number;
  category: string;
  is_active: boolean;
  created_at: string;
  updated_at?: string;
  retired: boolean;
}

/** Mirrors `modules/inventory/models.Drug` — moved here from
 * types/orders.ts, alongside its backend move (inventory owns the drug
 * catalog, not orders). */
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

/** Mirrors `modules/inventory/models.Orderable` — the department-scoped
 * service/billing catalog entry. `inventory_item_id` optionally links an
 * equipment/service orderable (e.g. "MRI scan") to its backing
 * InventoryItem (e.g. "MRI machine") — any category, catalog link only,
 * no reservation/availability-toggle logic. */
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
  inventory_item_id?: string;
}

/** Mirrors `modules/inventory/models.InventoryBatch`. */
export interface InventoryBatch {
  id: string;
  inventory_item_id: string;
  batch_number: string;
  expiry_date?: string;
  quantity: number;
  created_at: string;
}

/** Mirrors `modules/inventory/models.InventoryMovement`. */
export interface InventoryMovement {
  id: string;
  inventory_item_id: string;
  batch_id?: string;
  department_id?: number;
  movement_type: string;
  quantity: number;
  performed_by?: string;
  notes?: string;
  created_at: string;
}

/** Mirrors `modules/inventory/models.InventoryDispense`. */
export interface InventoryDispense {
  id: string;
  inventory_item_id: string;
  batch_id?: string;
  department_id: number;
  patient_id: string;
  order_id?: number;
  drug_order_id?: number;
  quantity: number;
  dispensed_by?: string;
  dispensed_at: string;
  notes?: string;
  processed_at?: string;
}

/** GET /inventory/items/:id response — eager-loads batches and recent
 * movements so the detail screen shows everything at once, per the safety
 * stakes involved (a hospital's stock ledger, not a place to summarize
 * away detail). */
export interface InventoryItemWithStock extends InventoryItem {
  batches: InventoryBatch[];
  recent_movements: InventoryMovement[];
}

/** POST /inventory/items body. `reorder_level` is required — a stock
 * ledger should never lack a low-stock threshold. `initial_quantity`, when
 * set, seeds real stock through the same batch+movement path a later
 * restock uses — never a bare quantity write. `drug` creates the Drug row
 * in the same request when `category === "drug"` and `drug_id` is unset —
 * the one-swoop path for the common case (a new drug and its initial
 * stock, together); passing `drug_id` instead (linking an existing drug)
 * leaves `drug` unused. */
export interface CreateInventoryItemRequest {
  item_name: string;
  item_code: string;
  department_id: number;
  category: string;
  concept_id?: number;
  drug_id?: string;
  unit_of_measure?: string;
  reorder_level: number;
  initial_quantity?: number;
  initial_batch_number?: string;
  initial_expiry_date?: string;
  drug?: CreateDrugRequest;
}

/** POST /inventory/drugs body — mirrors `models.CreateDrugRequest`. For
 * cataloging a drug into the formulary with no stock yet; the common case
 * (new drug + initial stock together) goes through
 * `CreateInventoryItemRequest.drug` instead. */
export interface CreateDrugRequest {
  concept_id: number;
  generic_name: string;
  strength?: string;
  dosage_form?: string;
  therapeutic_class?: string;
  schedule_class?: string;
  is_controlled?: boolean;
}

/** POST /inventory/orderables body — mirrors `models.CreateOrderableRequest`. */
export interface CreateOrderableRequest {
  concept_id: number;
  department_id: number;
  code: string;
  price: number;
  quantity?: number;
  is_panel?: boolean;
  inventory_item_id?: string;
}

/** POST /inventory/items/:id/batches body — receiving new stock into an
 * existing item. */
export interface CreateBatchRequest {
  inventory_item_id: string;
  batch_number: string;
  quantity: number;
  expiry_date?: string;
}

/** POST /inventory/items/:id/adjustments body — a manual correction
 * (breakage, expiry write-off, physical count reconciliation). `reason` is
 * always required given the stakes involved. */
export interface AdjustStockRequest {
  inventory_item_id: string;
  batch_id?: string;
  delta: number;
  reason: string;
}

/** POST /inventory/dispenses body — records a dispense synchronously; the
 * stock effect (current_quantity decrement) is applied asynchronously. */
export interface CreateDispenseRequest {
  inventory_item_id: string;
  batch_id?: string;
  department_id: number;
  patient_id: string;
  order_id?: number;
  drug_order_id?: number;
  quantity: number;
  notes?: string;
}
