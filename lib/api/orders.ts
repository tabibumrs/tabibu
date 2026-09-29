import type { HttpClient, QueryParams } from "./http-client";
import type { ListResponse } from "@/types/api";
import type {
  Order,
  CreateOrderRequest,
  UpdateOrderRequest,
  Orderable,
  Drug,
} from "@/types/orders";
export type { HttpClient } from "./http-client";

/** GET /orders — `params` is a bare `QueryParams` bag, same convention as
 * `lib/api/visits.ts`'s `listVisits` (backend declares its own accepted
 * filters via `options.filters`, see `models.ListOrdersFilterOptions`). */
export async function listOrders(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<Order>> {
  return client.get("/v1/orders", { params });
}

/** GET /orders/:id — order details are static once created, so callers
 * fetch in full upfront (see the returned `Order.drug_order`). */
export async function getOrder(client: HttpClient, id: number): Promise<Order> {
  const res = await client.get<{ data: Order }>(`/v1/orders/${id}`);
  return res.data;
}

/** POST /orders. */
export async function createOrder(
  client: HttpClient,
  body: CreateOrderRequest,
): Promise<Order> {
  return client.post("/v1/orders", body);
}

/** PUT /orders/:id — edit-in-place. */
export async function updateOrder(
  client: HttpClient,
  id: number,
  body: UpdateOrderRequest,
): Promise<Order> {
  const res = await client.put<{ data: Order }>(`/v1/orders/${id}`, body);
  return res.data;
}

/** DELETE /orders/:id — soft delete. */
export async function voidOrder(client: HttpClient, id: number): Promise<void> {
  return client.delete(`/v1/orders/${id}`);
}

/** GET /orders/orderables — backs the create-order form's service-catalog
 * async-select. */
export async function listOrderables(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<Orderable>> {
  return client.get("/v1/orders/orderables", { params });
}

/** GET /orders/drugs — backs both the create-order form's drug
 * async-select and a future pharmacy department screen's own drug search. */
export async function listDrugs(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<Drug>> {
  return client.get("/v1/orders/drugs", { params });
}
