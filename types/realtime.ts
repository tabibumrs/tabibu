/**
 * Mirrors the backend's realtime WebSocket wire format —
 * Backend/tabibu-server/pkg/notify/realtime/envelope.go and pkg/notify/realtime.go.
 * See design.md §15 for the connection/auth model.
 */

export type EnvelopeType = "notification" | "update" | "audit_log";

export interface Envelope<T = unknown> {
  type: EnvelopeType;
  data?: T;
}

/** Wire-format twin of the backend's notify.ActionPayload. */
export interface ActionPayload {
  actionType: string;
  module: string;
  params?: Record<string, unknown>;
}

export interface NotificationPayload {
  title: string;
  body: string;
  action?: ActionPayload;
  data?: Record<string, unknown>;
}

/**
 * Generic "this changed" signal — never carries a raw table/row identifier,
 * only module + a params vocabulary the publishing module defines (e.g.
 * { encounter_id: "..." }). navigate is present only when the update is
 * worth surfacing to a user not currently on the affected screen.
 */
export interface UpdatePayload {
  module: string;
  action: string;
  params?: Record<string, unknown>;
  navigate?: ActionPayload;
  data?: unknown;
}

/** Reserved — no backend writer publishes this shape yet. */
export interface AuditLogPayload {
  module: string;
  action: string;
  params?: Record<string, unknown>;
  performed_by?: string;
  data?: unknown;
}
