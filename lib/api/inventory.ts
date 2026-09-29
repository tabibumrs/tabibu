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
