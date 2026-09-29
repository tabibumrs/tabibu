/**
 * Billing store — real backend calls for `modules/billing`.
 *
 * Deliberately the stateless-passthrough shape (mirrors
 * `store/visits-store.ts`, not `store/patients-store.ts`'s cache) — the
 * opposite caching choice from `store/orders-store.ts`. Bills' *payment*
 * detail (transactions/payment_events) stays cheap/on-demand for later;
 * DataRow renders only cheaply-available Bill fields (status/amounts/
 * bill_number), not the full payment history, so there's no benefit to
 * caching whole pages the way orders' repeated-browse pattern justifies.
 */
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError, type QueryParams } from "@/lib/api/http-client";
import * as billingApi from "@/lib/api/billing";
import type { Result } from "@/store/patients-store";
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

function getClient() {
  const { activeProfileId, profiles } = useSessionStore.getState();
  const profile = profiles.find((p) => p.id === activeProfileId);
  if (!profile) throw new SDKError("No active profile", null);
  return getSessionClient(profile.backendUrl, {
    getAuthToken: () => useSessionStore.getState().activeToken,
  });
}

function errorMessage(err: unknown): string {
  if (err instanceof SDKError) return err.message;
  return "Something went wrong.";
}

interface BillingState {
  fetchBills: (params?: QueryParams) => Promise<Result<ListResponse<Bill>>>;
  getBill: (id: number) => Promise<Result<BillWithItems>>;
  generateBill: (body: GenerateBillRequest) => Promise<Result<BillWithItems>>;
  /** No payment-events/transaction detail fetching here — see this file's
   * own doc comment. */
  recordPayment: (
    billId: number,
    body: CreatePaymentRequest,
  ) => Promise<Result<RecordPaymentResponse>>;
  fetchProviders: () => Promise<Result<PaymentProvider[]>>;
  fetchBillingSummary: () => Promise<Result<BillingSummary>>;
}

export const useBillingStore = create<BillingState>()(() => ({
  fetchBills: async (params) => {
    try {
      const page = await billingApi.listBills(getClient(), params);
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  getBill: async (id) => {
    try {
      const bill = await billingApi.getBill(getClient(), id);
      return { ok: true, data: bill };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  generateBill: async (body) => {
    try {
      const bill = await billingApi.generateBill(getClient(), body);
      return { ok: true, data: bill };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  recordPayment: async (billId, body) => {
    try {
      const resp = await billingApi.recordPayment(getClient(), billId, body);
      return { ok: true, data: resp };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  fetchProviders: async () => {
    try {
      const providers = await billingApi.listProviders(getClient());
      return { ok: true, data: providers };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  fetchBillingSummary: async () => {
    try {
      const summary = await billingApi.getBillingSummary(getClient());
      return { ok: true, data: summary };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },
}));
