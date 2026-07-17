/**
 * Generic reconnecting WebSocket client — not notifications-specific, so any
 * future realtime endpoint (e.g. the admin logs viewer) can reuse it. Mirrors
 * the http-client.ts / session-client.ts split: this file owns the resilient
 * connection mechanics, callers own what the messages mean.
 */

export type ConnectionStatus = "disconnected" | "connecting" | "connected";

export interface RealtimeClientOptions {
  /**
   * Builds the connection URL (including auth token query param). Called
   * fresh on every connect/reconnect attempt — never snapshot the result,
   * the same "read live" rule this codebase already applies to getAuthToken
   * (design.md §7), since the active token/profile can change between
   * attempts.
   */
  buildUrl: () => string;
  /** Called with each parsed JSON message received from the server. */
  onMessage: (data: unknown) => void;
  /** Called whenever the connection status changes. */
  onStatusChange?: (status: ConnectionStatus) => void;
  /** Base backoff delay in ms before the first reconnect attempt. Default 1000. */
  baseBackoffMs?: number;
  /** Backoff is capped at this value. Default 30000 (30s). */
  maxBackoffMs?: number;
}

/**
 * RealtimeClient owns a single WebSocket connection with automatic,
 * exponentially-backed-off reconnection on unexpected close — handles poor
 * connectivity without the caller needing to think about it. A deliberate
 * disconnect() never triggers a reconnect.
 */
export class RealtimeClient {
  private ws: WebSocket | null = null;
  private manualClose = false;
  private backoffMs: number;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private status: ConnectionStatus = "disconnected";

  private readonly baseBackoffMs: number;
  private readonly maxBackoffMs: number;

  constructor(private readonly opts: RealtimeClientOptions) {
    this.baseBackoffMs = opts.baseBackoffMs ?? 1000;
    this.maxBackoffMs = opts.maxBackoffMs ?? 30000;
    this.backoffMs = this.baseBackoffMs;
  }

  /** Opens the connection. Safe to call again while already connecting/connected — a no-op in that case. */
  connect(): void {
    this.manualClose = false;
    if (this.ws) return;
    this.open();
  }

  /** Closes the connection and stops any pending reconnect attempt. */
  disconnect(): void {
    this.manualClose = true;
    this.clearReconnectTimer();
    this.ws?.close();
    this.ws = null;
    this.setStatus("disconnected");
  }

  /**
   * If not already open and not manually closed, reconnect immediately
   * instead of waiting out the current backoff interval. Intended to be
   * called from the app-active hook when the app returns to the foreground —
   * a backgrounded app's socket is often silently dropped by the OS with no
   * close event ever firing, so this is a deliberate "check now" escape
   * hatch rather than relying solely on the passive reconnect path.
   */
  checkConnection(): void {
    if (this.manualClose) return;
    if (this.ws?.readyState === WebSocket.OPEN) return;
    this.clearReconnectTimer();
    this.backoffMs = this.baseBackoffMs;
    this.open();
  }

  getStatus(): ConnectionStatus {
    return this.status;
  }

  private open(): void {
    this.setStatus("connecting");
    const ws = new WebSocket(this.opts.buildUrl());
    this.ws = ws;

    ws.onopen = () => {
      this.backoffMs = this.baseBackoffMs; // reset backoff on a successful connect
      this.setStatus("connected");
    };

    ws.onmessage = (event) => {
      try {
        this.opts.onMessage(JSON.parse(event.data));
      } catch {
        // Malformed frame — ignore rather than drop the connection, matching
        // the server's own tolerance for malformed inbound frames.
      }
    };

    ws.onclose = () => {
      this.ws = null;
      this.setStatus("disconnected");
      if (!this.manualClose) this.scheduleReconnect();
    };

    ws.onerror = () => {
      // onclose always follows onerror for a WebSocket — no separate handling needed here.
      ws.close();
    };
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.open();
    }, this.backoffMs);
    this.backoffMs = Math.min(this.backoffMs * 2, this.maxBackoffMs);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private setStatus(status: ConnectionStatus): void {
    this.status = status;
    this.opts.onStatusChange?.(status);
  }
}
