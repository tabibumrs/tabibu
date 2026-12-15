/**
 * Notifications store — persisted channel prefs, plus the realtime
 * WebSocket connection (docs/architecture.md, Realtime), owned here because the backend
 * route it talks to is registered by the notifications module (one store
 * per backend module). Data-handling only — connect/parse/expose via
 * subscribeToUpdates; no screen renders from it yet.
 */
import { create } from "zustand";
import { asyncStorage } from "@/lib/async-storage";
import { getSessionClient } from "@/lib/api/session-client";
import {
  RealtimeClient,
  type ConnectionStatus,
} from "@/lib/api/websocket-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError } from "@/lib/api/http-client";
import { toast } from "@/components/ui/toast";
import * as notificationsApi from "@/lib/api/notifications";
import type { QueryParams } from "@/lib/api/http-client";
import type { ListMeta } from "@/types/api";
import type { InboxItem } from "@/types/notifications";
import type { Result } from "@/store/patients-store";
import type {
  Envelope,
  NotificationPayload,
  UpdatePayload,
} from "@/types/realtime";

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

// --- Realtime connection ---------------------------------------------------

const MAX_STORED_NOTIFICATIONS = 50;

/**
 * Survives Fast Refresh — `create()`'s factory below re-runs on every dev
 * reload of this module (or anything upstream of it, e.g. session-store),
 * which would otherwise construct a brand-new `RealtimeClient` each time.
 * The old one's live socket is never told to close (nothing still
 * references it once the module is swapped), so it leaks: a fresh
 * connection opens, the previous one is just abandoned, open, on the
 * server. Stashing the client on `globalThis` — the one thing a module
 * swap doesn't replace — lets a reload reuse the same client/socket
 * instead. `handlers` exists because the client's `onMessage`/
 * `onStatusChange` still need to reach *this* run's `set`/`get` (a fresh
 * store object every reload), not a discarded one — the client is
 * constructed once ever, calling through this mutable indirection, which
 * every factory run rebinds to itself.
 *
 * `disconnectTimer`/`connectedUrl` back the debounce in `connect`/
 * `disconnect` below (also for surviving Fast Refresh — a factory-local
 * `let` would leave the old store instance's pending timer and the new
 * instance's `connect()` call unable to see each other at all).
 */
declare global {
  var __tabibuRealtimeNotifications:
    | {
        client: RealtimeClient;
        handlers: {
          onMessage: (data: unknown) => void;
          onStatusChange: (status: ConnectionStatus) => void;
        };
        disconnectTimer: ReturnType<typeof setTimeout> | null;
        connectedUrl: string | null;
      }
    | undefined;
}

/** Builds the WS URL fresh on every (re)connect — never snapshot this; the
 * active profile/token can change between attempts (docs/architecture.md's "read
 * live" rule). */
function buildRealtimeUrl(): string {
  const { activeProfileId, profiles, activeToken } = useSessionStore.getState();
  const profile = profiles.find((p) => p.id === activeProfileId);
  if (!profile) throw new SDKError("No active profile", null);
  const wsBase = profile.backendUrl.replace(/^http/, "ws"); // http->ws, https->wss
  const token = activeToken ?? "";
  return `${wsBase}/v1/notifications/realtime/ws?token=${encodeURIComponent(token)}`;
}

type UpdateListener = (update: UpdatePayload) => void;

/** Per-module pub/sub for `update` envelopes, kept outside zustand state
 * (callbacks aren't serializable). Domain stores subscribe TO this store;
 * this store never imports a domain store, keeping the boundary
 * one-directional. */
const updateListeners = new Map<string, Set<UpdateListener>>();

function subscribeToUpdates(module: string, cb: UpdateListener): () => void {
  const set = updateListeners.get(module) ?? new Set<UpdateListener>();
  set.add(cb);
  updateListeners.set(module, set);
  return () => {
    set.delete(cb);
    if (set.size === 0) updateListeners.delete(module);
  };
}

function emitUpdate(update: UpdatePayload) {
  updateListeners.get(update.module)?.forEach((cb) => cb(update));
}

const STORAGE_KEY = "tabibu-notification-prefs";

export interface NotificationPrefs {
  push: boolean;
  email: boolean;
  sms: boolean;
  inApp: boolean;
}

const DEFAULT_PREFS: NotificationPrefs = {
  push: false,
  email: false,
  sms: false,
  inApp: false,
};

interface NotificationsState {
  prefs: NotificationPrefs;
  hasHydrated: boolean;
  setNotificationPref: (key: keyof NotificationPrefs, value: boolean) => void;
  status: ConnectionStatus;
  notifications: NotificationPayload[];

  /** The signed-in person's inbox (GET /notifications), newest first —
   * what the Notifications screen and the dashboard card render. Refetched
   * whenever a realtime notification arrives. */
  inbox: InboxItem[];
  inboxMeta: ListMeta | null;
  unread: number;
  fetchInbox: (params?: QueryParams) => Promise<Result<InboxItem[]>>;
  fetchUnread: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  connect: () => void;
  disconnect: () => void;
  /** Reconnect now rather than waiting out the current backoff — call from
   * the app-active hook (not yet wired to anything, see hooks/use-app-active). */
  checkConnection: () => void;
}

function save(prefs: NotificationPrefs) {
  asyncStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)).catch(() => {});
}

export const useNotificationsStore = create<NotificationsState>()((
  set,
  get,
) => {
  asyncStorage
    .getItem(STORAGE_KEY)
    .then((raw: string | null) => {
      const prefs = raw
        ? {
            ...DEFAULT_PREFS,
            ...(JSON.parse(raw) as Partial<NotificationPrefs>),
          }
        : DEFAULT_PREFS;
      set({ prefs, hasHydrated: true });
    })
    .catch(() => set({ hasHydrated: true }));

  function handleMessage(data: unknown) {
    const envelope = data as Envelope;
    if (!envelope || typeof envelope.type !== "string") return;

    switch (envelope.type) {
      case "notification": {
        const payload = envelope.data as NotificationPayload;
        const next = [payload, ...get().notifications].slice(
          0,
          MAX_STORED_NOTIFICATIONS,
        );
        set({ notifications: next });
        void get().fetchInbox();
        break;
      }
      case "update": {
        emitUpdate(envelope.data as UpdatePayload);
        break;
      }
      case "audit_log":
        // Reserved — no backend writer publishes this yet (docs/architecture.md, Realtime).
        break;
      default:
        break; // unrecognized type — ignore rather than throw, matching server tolerance
    }
  }

  // Surfaced once the very first connect succeeds — before that, "connecting"
  // is just app boot, not a reconnect, and shouldn't announce itself. Seeded
  // from the (possibly reused, see below) client's real status, not always
  // `false` — a client surviving a reload from an already-connected state
  // shouldn't need a second connect before its first drop gets a toast.
  let hasConnectedOnce =
    globalThis.__tabibuRealtimeNotifications?.client.getStatus() ===
    "connected";
  // Bridges RealtimeClient's status callbacks into one `toast.promise` per
  // reconnect saga (however many backoff attempts it actually takes), not
  // one per attempt — RealtimeClient retries forever with capped backoff
  // and has no terminal failure state, so a toast per failed attempt while
  // genuinely offline would fire every few seconds indefinitely. `reject`
  // only fires from a manual `disconnect()` mid-saga (see below); a normal
  // failed attempt just keeps the same toast pending through the next one.
  let reconnectResolve: (() => void) | null = null;
  let reconnectReject: (() => void) | null = null;

  const handlers = globalThis.__tabibuRealtimeNotifications?.handlers ?? {
    onMessage: (_data: unknown) => {},
    onStatusChange: (_status: ConnectionStatus) => {},
  };
  // Rebind to *this* run's closures on every factory run (including a Fast
  // Refresh reuse) — the client below calls through `handlers`, never these
  // directly, so a reused client always reaches the current `set`/`get`.
  handlers.onMessage = handleMessage;
  handlers.onStatusChange = (status) => {
    set({ status });

    if (status === "connected") {
      hasConnectedOnce = true;
      reconnectResolve?.();
      reconnectResolve = null;
      reconnectReject = null;
      return;
    }

    if (status === "connecting" && hasConnectedOnce && !reconnectResolve) {
      const reconnected = new Promise<void>((resolve, reject) => {
        reconnectResolve = resolve;
        reconnectReject = reject;
      });
      toast
        .promise(reconnected, {
          loading: "Reconnecting with server…",
          success: "Reconnected",
          error: "Couldn't reconnect",
        })
        .catch(() => {});
    }
  };

  const client =
    globalThis.__tabibuRealtimeNotifications?.client ??
    new RealtimeClient({
      buildUrl: buildRealtimeUrl,
      onMessage: (data) => handlers.onMessage(data),
      // Nothing else surfaces `status`, and the reconnect lifecycle is
      // otherwise silent — recorded here so connection issues are debuggable
      // without instrumenting call sites individually.
      onStatusChange: (status) => handlers.onStatusChange(status),
    });
  globalThis.__tabibuRealtimeNotifications = {
    client,
    handlers,
    disconnectTimer:
      globalThis.__tabibuRealtimeNotifications?.disconnectTimer ?? null,
    connectedUrl:
      globalThis.__tabibuRealtimeNotifications?.connectedUrl ?? null,
  };

  return {
    prefs: DEFAULT_PREFS,
    hasHydrated: false,
    setNotificationPref: (key, value) => {
      const next = { ...get().prefs, [key]: value };
      set({ prefs: next });
      save(next);
    },
    status: client.getStatus(),
    notifications: [],

    inbox: [],
    inboxMeta: null,
    unread: 0,
    fetchInbox: async (params) => {
      try {
        const page = await notificationsApi.listInbox(getClient(), { per_page: 50, ...params });
        set({ inbox: page.data ?? [], inboxMeta: page.options.meta });
        void get().fetchUnread();
        return { ok: true, data: page.data ?? [] };
      } catch (err) {
        return { ok: false, error: errorMessage(err) };
      }
    },
    fetchUnread: async () => {
      try {
        set({ unread: await notificationsApi.unreadCount(getClient()) });
      } catch {
        // Badge stays as it was — not worth surfacing.
      }
    },
    markRead: async (id) => {
      const item = get().inbox.find((n) => n.id === id);
      if (!item || item.isRead) return;
      set((s) => ({
        inbox: s.inbox.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
        unread: Math.max(0, s.unread - 1),
      }));
      try {
        await notificationsApi.markRead(getClient(), id);
      } catch {
        void get().fetchInbox();
      }
    },
    markAllRead: async () => {
      set((s) => ({ inbox: s.inbox.map((n) => ({ ...n, isRead: true })), unread: 0 }));
      try {
        await notificationsApi.markAllRead(getClient());
      } catch (err) {
        toast.error("Couldn't mark notifications read", { description: errorMessage(err) });
        void get().fetchInbox();
      }
    },
    // `disconnect()` doesn't close the socket immediately — it debounces by
    // one tick, because `_layout.tsx`'s connect/disconnect effect lives on
    // RootLayout, and Fast Refresh of a widely-imported non-component module
    // (this store, session-store, anything upstream) has no refresh
    // boundary of its own, so Metro propagates the reload up to RootLayout —
    // a full unmount+remount that runs this same effect's cleanup and setup
    // back to back for a connection nothing about auth/profile changed.
    // `connect()` cancels that pending disconnect when it arrives for the
    // *same* url (same profile/token) — a remount echo, not a real
    // reconnect request — and leaves the existing socket untouched. A
    // *different* url (a genuine profile switch) lets the disconnect
    // through immediately instead of waiting out the debounce, then
    // reconnects, so the old profile's socket never lingers.
    connect: () => {
      const stash = globalThis.__tabibuRealtimeNotifications!;
      const url = buildRealtimeUrl();
      if (stash.disconnectTimer) {
        clearTimeout(stash.disconnectTimer);
        stash.disconnectTimer = null;
        if (stash.connectedUrl === url) return;
        client.disconnect();
        reconnectReject?.();
        reconnectResolve = null;
        reconnectReject = null;
      }
      stash.connectedUrl = url;
      client.connect();
    },
    disconnect: () => {
      const stash = globalThis.__tabibuRealtimeNotifications!;
      if (stash.disconnectTimer) clearTimeout(stash.disconnectTimer);
      stash.disconnectTimer = setTimeout(() => {
        stash.disconnectTimer = null;
        stash.connectedUrl = null;
        client.disconnect();
        reconnectReject?.();
        reconnectResolve = null;
        reconnectReject = null;
      }, 0);
    },
    checkConnection: () => client.checkConnection(),
  };
});

export { subscribeToUpdates };
