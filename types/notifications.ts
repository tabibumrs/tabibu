import type { ActionPayload } from "@/types/realtime";

/** Mirrors `notifications/models.InboxItem` — one notification as its
 * recipient sees it (read state is per person). `id` is the recipient's
 * target id, which mark-as-read addresses. camelCase, like the rest of the
 * notifications module's JSON. */
export interface InboxItem {
  id: string;
  notificationId: string;
  notificationType: string;
  title: string;
  body: string;
  payload: { action?: ActionPayload };
  imageUrl?: string;
  targetResourceId?: string;
  targetResourceType?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}
