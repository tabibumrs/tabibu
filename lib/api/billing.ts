import type { HttpClient, QueryParams } from "./http-client";
import type { ListResponse } from "@/types/api";
import type {
  Bill,
  BillWithItems,
  GenerateBillRequest,
  CreatePaymentRequest,
  RecordPaymentResponse,
  PaymentProvider,
  BillingSummary,
} from "@/types/billing";
export type { HttpClient } from "./http-client";

/** GET /billing/bills — `params` is a bare `QueryParams` bag, same
 * convention as `lib/api/visits.ts`'s `listVisits`. */
export async function listBills(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<Bill>> {
  return client.get("/v1/billing/bills", { params });
}

/** GET /billing/bills/:id. */
export async function getBill(client: HttpClient, id: number): Promise<BillWithItems> {
  const res = await client.get<{ data: BillWithItems }>(`/v1/billing/bills/${id}`);
  return res.data;
}

/** POST /billing/bills. */
export async function generateBill(
  client: HttpClient,
  body: GenerateBillRequest,
): Promise<BillWithItems> {
  return client.post("/v1/billing/bills", body);
}

/** POST /billing/bills/:id/payments — response is a plain
 * RecordPaymentResponse whether the backend answered 201 (settled) or 202
 * (pending, a non-cash provider with no completion consumer yet) — the
 * caller branches on `.payment` being present, not the HTTP status. */
export async function recordPayment(
  client: HttpClient,
  billId: number,
  body: CreatePaymentRequest,
): Promise<RecordPaymentResponse> {
  return client.post(`/v1/billing/bills/${billId}/payments`, body);
}

/** GET /billing/bills/summary — backs the billing screen's per-status
 * summary cards. */
export async function getBillingSummary(client: HttpClient): Promise<BillingSummary> {
  return client.get("/v1/billing/bills/summary");
}

/** GET /billing/providers — includes inactive providers so the frontend can
 * show a disabled "coming soon" option rather than omitting one entirely. */
export async function listProviders(client: HttpClient): Promise<PaymentProvider[]> {
  return client.get("/v1/billing/providers");
}
