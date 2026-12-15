/**
 * Generic reconnecting WebSocket client — not notifications-specific, so any
 * future realtime endpoint (e.g. the admin logs viewer) can reuse it. Mirrors
 * the http-client.ts / session-client.ts split: this file owns the resilient
 * connection mechanics, callers own what the messages mean.
 */

export type ConnectionStatus = "disconnected" | "connecting" | "connected";

export interface RealtimeClientOptions {
  /**
   * Builds the connection URL (including auth token). Called fresh on every
   * connect/reconnect attempt — never snapshot the result, since the active
   * token/profile can change between attempts (same "read live" rule as
   * getAuthToken, docs/architecture.md, Auth).
   */
  buildUrl: () => string;
  /** Called with each parsed JSON message received from the server — or,
   * with `raw`, the frame's text unparsed. */
  onMessage: (data: unknown) => void;
  /** Pass frames through as plain strings instead of JSON-parsing them —
   * for endpoints that stream raw text (the admin logs socket). */
  raw?: boolean;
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
   * Reconnects immediately (skipping the backoff wait) if not already open
   * and not manually closed. For the app-active hook on foreground return —
   * a backgrounded socket is often silently dropped by the OS with no close
   * event, so passive reconnect alone isn't enough.
   */
  checkConnection(): void {
    if (this.manualClose) return;
    if (this.ws?.readyState === WebSocket.OPEN) return;
    this.clearReconnectTimer();
    this.backoffMs = this.baseBackoffMs;
    this.open();
  }

  /** Sends a text frame if the socket is open; returns whether it was sent.
   * Nothing is queued — a frame sent while disconnected is dropped. */
  send(data: string): boolean {
    if (this.ws?.readyState !== WebSocket.OPEN) return false;
    this.ws.send(data);
    return true;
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
      if (this.opts.raw) {
        this.opts.onMessage(String(event.data));
        return;
      }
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
