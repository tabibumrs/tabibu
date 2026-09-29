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
 * restock uses — never a bare quantity write. */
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
