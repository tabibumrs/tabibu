/**
 * Orders store — real backend calls for `modules/orders`. Replaces the old
 * in-memory `ClinicalOrder` prototype (design.md §13 demo state).
 *
 * Follows `store/patients-store.ts`'s cache shape (`lists`/coreParamsKey),
 * not `store/visits-store.ts`'s stateless-passthrough shape — orders get
 * read repeatedly across the patient-detail tab and the top-level queue
 * screen, and benefit from a shared cache. No realtime subscription is
 * wired yet — there's no frontend-facing broadcast topic for orders (only
 * the backend-internal `orders.new` topic, a different mechanism, with no
 * consumer today) — a natural follow-up once one exists.
 *
 * `getOrder(id)` is a plain one-shot fetch with no per-order cache layer:
 * orders are static once created (their price/instructions/drug detail
 * never change), so there's no freshness problem a cache would solve.
 */
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError, type QueryParams } from "@/lib/api/http-client";
import * as ordersApi from "@/lib/api/orders";
import type { Result } from "@/store/patients-store";
import type { ListOptions, ListResponse } from "@/types/api";
import type {
  Order,
  CreateOrderRequest,
  UpdateOrderRequest,
  Orderable,
  Drug,
} from "@/types/orders";
import { coreParamsKey, GLOBAL_LIST_KEY } from "@/lib/api/utils";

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

export const EMPTY_ORDERS: Order[] = [];

interface OrdersState {
  /** Mirror of `lists[GLOBAL_LIST_KEY]` — the top-level orders queue reads
   * this the same way patients-store's own top-level mirror works. */
  orders: Order[];
  listOptions: ListOptions | null;
  /** Every `fetchOrders(...)` result this session, keyed by
   * `coreParamsKey(params)` — one entry per distinct filter (a patient's
   * orders tab, a department/status-filtered queue tab, ...). */
  lists: Record<string, { data: Order[]; options: ListOptions | null }>;

  fetchOrders: (params?: QueryParams) => Promise<Result<ListResponse<Order>>>;
  getOrder: (id: number) => Promise<Result<Order>>;
  createOrder: (body: CreateOrderRequest) => Promise<Result<Order>>;
  updateOrder: (id: number, body: UpdateOrderRequest) => Promise<Result<Order>>;
  voidOrder: (id: number) => Promise<Result<void>>;

  listOrderables: (
    params?: QueryParams,
  ) => Promise<Result<ListResponse<Orderable>>>;
  listDrugs: (params?: QueryParams) => Promise<Result<ListResponse<Drug>>>;
}

export const useOrdersStore = create<OrdersState>((set) => ({
  orders: [],
  listOptions: null,
  lists: { [GLOBAL_LIST_KEY]: { data: [], options: null } },

  fetchOrders: async (params) => {
    try {
      const page = await ordersApi.listOrders(getClient(), params);
      const key = coreParamsKey(params);
      set((s) => {
        const lists = {
          ...s.lists,
          [key]: { data: page.data, options: page.options },
        };
        return key === GLOBAL_LIST_KEY
          ? { lists, orders: page.data, listOptions: page.options }
          : { lists };
      });
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  getOrder: async (id) => {
    try {
      const order = await ordersApi.getOrder(getClient(), id);
      return { ok: true, data: order };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  createOrder: async (body) => {
    try {
      const order = await ordersApi.createOrder(getClient(), body);
      return { ok: true, data: order };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  updateOrder: async (id, body) => {
    try {
      const order = await ordersApi.updateOrder(getClient(), id, body);
      return { ok: true, data: order };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  voidOrder: async (id) => {
    try {
      await ordersApi.voidOrder(getClient(), id);
      return { ok: true, data: undefined };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  listOrderables: async (params) => {
    try {
      const page = await ordersApi.listOrderables(getClient(), params);
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  listDrugs: async (params) => {
    try {
      const page = await ordersApi.listDrugs(getClient(), params);
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },
}));
