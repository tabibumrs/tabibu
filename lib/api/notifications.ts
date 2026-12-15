import type { HttpClient, QueryParams } from "./http-client";
import type { ListResponse } from "@/types/api";
import type { InboxItem } from "@/types/notifications";
export type { HttpClient } from "./http-client";

/** GET /notifications — the signed-in person's own inbox, newest first.
 * `{ unread: "true" }` narrows to unread. */
export async function listInbox(
  client: HttpClient,
  params?: QueryParams,
): Promise<ListResponse<InboxItem>> {
  return client.get("/v1/notifications/", { params });
}

/** GET /notifications/unread-count — the badge figure. */
export async function unreadCount(client: HttpClient): Promise<number> {
  const res = await client.get<{ data: { unread: number } }>("/v1/notifications/unread-count");
  return res.data.unread;
}

/** PUT /notifications/:id/read — `id` is the inbox item id. */
export async function markRead(client: HttpClient, id: string): Promise<void> {
  await client.put(`/v1/notifications/${id}/read`);
}

/** PUT /notifications/read-all. */
export async function markAllRead(client: HttpClient): Promise<void> {
  await client.put("/v1/notifications/read-all");
}
