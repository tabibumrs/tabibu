import type { HttpClient, QueryParams } from "./http-client";
import type { ListResponse } from "@/types/api";
import type {
  InventoryItem,
  InventoryItemWithStock,
  InventoryBatch,
  InventoryDispense,
  CreateInventoryItemRequest,
  CreateBatchRequest,
  AdjustStockRequest,
  CreateDispenseRequest,
  Orderable,
  Drug,
  CreateDrugRequest,
  CreateOrderableRequest,
} from "@/types/inventory";
export type { HttpClient } from "./http-client";

/** GET /inventory/items — `params` is a bare `QueryParams` bag, same
 * convention as `lib/api/orders.ts`'s `listOrders`. */
export async function listInventoryItems(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<InventoryItem>> {
  return client.get("/v1/inventory/items", { params });
}

/** GET /inventory/items/:id — eager-loads batches and recent movements. */
export async function getInventoryItem(
  client: HttpClient,
  id: string,
): Promise<InventoryItemWithStock> {
  const res = await client.get<{ data: InventoryItemWithStock }>(`/v1/inventory/items/${id}`);
  return res.data;
}

/** POST /inventory/items. */
export async function createInventoryItem(
  client: HttpClient,
  body: CreateInventoryItemRequest,
): Promise<InventoryItem> {
  return client.post("/v1/inventory/items", body);
}

/** POST /inventory/items/:id/batches — receiving new stock. */
export async function createBatch(
  client: HttpClient,
  itemId: string,
  body: CreateBatchRequest,
): Promise<InventoryBatch> {
  return client.post(`/v1/inventory/items/${itemId}/batches`, body);
}

/** POST /inventory/items/:id/adjustments — a manual stock correction. */
export async function adjustStock(
  client: HttpClient,
  itemId: string,
  body: AdjustStockRequest,
): Promise<void> {
  return client.post(`/v1/inventory/items/${itemId}/adjustments`, body);
}

/** POST /inventory/dispenses — records a dispense synchronously; the stock
 * effect is applied asynchronously (see modules/inventory/messaging). */
export async function createDispense(
  client: HttpClient,
  body: CreateDispenseRequest,
): Promise<InventoryDispense> {
  return client.post("/v1/inventory/dispenses", body);
}

/** GET /inventory/orderables — backs the create-order form's service-catalog
 * async-select. Moved here from lib/api/orders.ts alongside the backend's own
 * catalog-ownership move. */
export async function listOrderables(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<Orderable>> {
  return client.get("/v1/inventory/orderables", { params });
}

/** GET /inventory/orderables/:id. */
export async function getOrderable(client: HttpClient, id: number): Promise<Orderable> {
  const res = await client.get<{ data: Orderable }>(`/v1/inventory/orderables/${id}`);
  return res.data;
}

/** POST /inventory/orderables. */
export async function createOrderable(
  client: HttpClient,
  body: CreateOrderableRequest,
): Promise<Orderable> {
  return client.post("/v1/inventory/orderables", body);
}

/** GET /inventory/drugs — backs both the create-order form's drug
 * async-select and a future pharmacy department screen's own drug search. */
export async function listDrugs(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<Drug>> {
  return client.get("/v1/inventory/drugs", { params });
}

/** GET /inventory/drugs/:id. */
export async function getDrug(client: HttpClient, id: string): Promise<Drug> {
  const res = await client.get<{ data: Drug }>(`/v1/inventory/drugs/${id}`);
  return res.data;
}

/** POST /inventory/drugs — catalogs a drug into the formulary with no stock
 * yet; the common case (new drug + initial stock together) goes through
 * `createInventoryItem`'s own `drug` field instead. */
export async function createDrug(client: HttpClient, body: CreateDrugRequest): Promise<Drug> {
  return client.post("/v1/inventory/drugs", body);
}
