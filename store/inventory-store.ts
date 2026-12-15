/**
 * Inventory store — real backend calls for `modules/inventory`.
 *
 * Follows `store/patients-store.ts`'s cache shape (`lists`/coreParamsKey),
 * same reasoning as `store/orders-store.ts` — inventory items get browsed
 * and re-browsed across the list and detail screens repeatedly.
 */
import type { StoredFile } from "@/types/files";
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError, type QueryParams } from "@/lib/api/http-client";
import * as inventoryApi from "@/lib/api/inventory";
import type { Result } from "@/store/patients-store";
import type { ListOptions, ListResponse } from "@/types/api";
import type {
  InventoryItem,
  InventoryItemWithStock,
  CreateInventoryItemRequest,
  CreateBatchRequest,
  AdjustStockRequest,
  CreateDispenseRequest,
  Orderable,
  Drug,
  CreateDrugRequest,
  CreateOrderableRequest,
} from "@/types/inventory";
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

/** `included.images` (one primary StoredFile per record id) → url by id. */
export function coverUrls(
  included: Record<string, unknown> | undefined,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, file] of Object.entries(included ?? {})) {
    const url = (file as StoredFile | undefined)?.url;
    if (url) out[id] = url;
  }
  return out;
}

interface InventoryState {
  items: InventoryItem[];
  listOptions: ListOptions | null;
  lists: Record<string, { data: InventoryItem[]; options: ListOptions | null }>;
  /** Each listed item's cover photo URL, by item id — from the list's own
   * `include=images`, so rows never fetch per-item. */
  coverPhotos: Record<string, string>;

  fetchInventoryItems: (
    params?: QueryParams,
  ) => Promise<Result<ListResponse<InventoryItem>>>;
  getInventoryItem: (id: string) => Promise<Result<InventoryItemWithStock>>;
  createInventoryItem: (
    body: CreateInventoryItemRequest,
  ) => Promise<Result<InventoryItem>>;
  createBatch: (
    itemId: string,
    body: CreateBatchRequest,
  ) => Promise<Result<void>>;
  adjustStock: (itemId: string, body: AdjustStockRequest) => Promise<Result<void>>;
  createDispense: (body: CreateDispenseRequest) => Promise<Result<void>>;

  listOrderables: (
    params?: QueryParams,
  ) => Promise<Result<ListResponse<Orderable>>>;
  getOrderable: (id: number) => Promise<Result<Orderable>>;
  createOrderable: (body: CreateOrderableRequest) => Promise<Result<Orderable>>;
  listDrugs: (params?: QueryParams) => Promise<Result<ListResponse<Drug>>>;
  getDrug: (id: string) => Promise<Result<Drug>>;
  createDrug: (body: CreateDrugRequest) => Promise<Result<Drug>>;
}

export const useInventoryStore = create<InventoryState>((set) => ({
  items: [],
  listOptions: null,
  lists: { [GLOBAL_LIST_KEY]: { data: [], options: null } },
  coverPhotos: {},

  fetchInventoryItems: async (params) => {
    try {
      const page = await inventoryApi.listInventoryItems(getClient(), {
        ...params,
        include: "images",
      });
      const key = coreParamsKey(params);
      const covers = coverUrls(page.included?.images);
      set((s) => {
        const lists = {
          ...s.lists,
          [key]: { data: page.data, options: page.options },
        };
        const coverPhotos = { ...s.coverPhotos, ...covers };
        return key === GLOBAL_LIST_KEY
          ? { lists, coverPhotos, items: page.data, listOptions: page.options }
          : { lists, coverPhotos };
      });
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  getInventoryItem: async (id) => {
    try {
      const item = await inventoryApi.getInventoryItem(getClient(), id);
      return { ok: true, data: item };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  createInventoryItem: async (body) => {
    try {
      const item = await inventoryApi.createInventoryItem(getClient(), body);
      return { ok: true, data: item };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  createBatch: async (itemId, body) => {
    try {
      await inventoryApi.createBatch(getClient(), itemId, body);
      return { ok: true, data: undefined };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  adjustStock: async (itemId, body) => {
    try {
      await inventoryApi.adjustStock(getClient(), itemId, body);
      return { ok: true, data: undefined };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  createDispense: async (body) => {
    try {
      await inventoryApi.createDispense(getClient(), body);
      return { ok: true, data: undefined };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  listOrderables: async (params) => {
    try {
      const page = await inventoryApi.listOrderables(getClient(), params);
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  getOrderable: async (id) => {
    try {
      const orderable = await inventoryApi.getOrderable(getClient(), id);
      return { ok: true, data: orderable };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  createOrderable: async (body) => {
    try {
      const orderable = await inventoryApi.createOrderable(getClient(), body);
      return { ok: true, data: orderable };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  listDrugs: async (params) => {
    try {
      const page = await inventoryApi.listDrugs(getClient(), params);
      return { ok: true, data: page };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  getDrug: async (id) => {
    try {
      const drug = await inventoryApi.getDrug(getClient(), id);
      return { ok: true, data: drug };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },

  createDrug: async (body) => {
    try {
      const drug = await inventoryApi.createDrug(getClient(), body);
      return { ok: true, data: drug };
    } catch (err) {
      return { ok: false, error: errorMessage(err) };
    }
  },
}));
