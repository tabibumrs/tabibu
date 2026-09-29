/** Mirrors `modules/billing/models.PaymentProvider`. */
export interface PaymentProvider {
  provider_name: string;
  provider_type: string;
  display_name: string;
  is_active: boolean;
  config: Record<string, unknown>;
}

/** Mirrors `modules/billing/models.Bill`. */
export interface Bill {
  id: number;
  bill_number: string;
  patient_id: string;
  visit_id: number;
  status: string;
  total_amount: number;
  paid_amount: number;
  waived_amount: number;
  notes?: string;
  created_at: string;
  updated_at?: string;
  voided: boolean;
  voided_by?: string;
  date_voided?: string;
  void_reason?: string;
}

/** Mirrors `modules/billing/models.BillItem`. */
export interface BillItem {
  id: number;
  bill_id: number;
  order_id?: number;
  description: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
  discount: number;
  total: number;
  voided: boolean;
}

/** GET /billing/bills/:id response — bill items are as static as an order
 * once generated, eager-loaded. Deliberately no transactions/payment_events
 * — bills.paid_amount/status already tell the settled-or-not story cheaply;
 * on-demand event fetching for the detail view is a documented future
 * deferral, not built this phase. */
export interface BillWithItems extends Bill {
  items: BillItem[];
}

/** Mirrors `modules/billing/models.Transaction`. */
export interface Transaction {
  id: string;
  provider: string;
  target_resource_id: string;
  target_resource_type: string;
  transaction_type: string;
  amount: number;
  currency: string;
  payload: Record<string, unknown>;
  claim_reference?: string;
  member_number?: string;
  preauth_reference?: string;
  created_at: string;
  updated_at: string;
}

/** Mirrors `modules/billing/models.Payment`. */
export interface Payment {
  id: string;
  transaction_id: string;
  target_resource_id: string;
  provider: string;
  status: string;
  amount: number;
  currency: string;
  created_at: string;
  updated_at: string;
}

/** POST /billing/bills body. */
export interface GenerateBillRequest {
  visit_id: number;
}

/** POST /billing/bills/:id/payments body — `provider` is validated against
 * active payment_providers rows, any active provider is accepted, not just
 * "cash" (the backend is built generically — see modules/billing/repo/
 * record_payment.go — even though the UI only enables cash this phase). */
export interface CreatePaymentRequest {
  provider: string;
  amount: number;
  notes?: string;
}

/** POST /billing/bills/:id/payments response — `payment` is undefined when
 * the transaction is left pending for a non-cash provider (a 202 response,
 * no completion consumer exists yet this phase); present when settled
 * immediately (the cash path, a 201 response). */
export interface RecordPaymentResponse {
  transaction: Transaction;
  payment?: Payment;
}

/** GET /billing/bills/summary response — one aggregate per
 * bill_status_enum value, backs the billing screen's summary cards. */
export interface BillingSummary {
  open: number;
  partial: number;
  paid: number;
  waived: number;
  cancelled: number;
}
