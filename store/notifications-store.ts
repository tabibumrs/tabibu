/**
 * Notifications store — persistent notification channel preferences, plus
 * the realtime WebSocket connection (design.md §15). The realtime channel is
 * owned here because the backend route it talks to (/v1/notifications/realtime/ws)
 * is itself registered by the notifications module — one store per backend
 * module, same boundary on both sides.
 *
 * The realtime piece is data-handling only: connect, parse envelopes, hold/
 * expose them via subscribeToUpdates. No screen rendering is wired to it yet.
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

/** Builds the WS URL fresh on every (re)connect — never snapshot this; the
 * active profile/token can change between attempts (design.md §7's "read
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

/**
 * Per-module pub/sub for `update` envelopes, kept outside the reactive
 * zustand state (callbacks aren't serializable/comparable state). This is
 * the extensibility point: a domain store (patients-store, orders-store, …)
 * subscribes TO this store in later work — notifications-store never
 * imports a domain store itself, keeping the module boundary one-directional.
 */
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

  // Realtime connection
  status: ConnectionStatus;
  notifications: NotificationPayload[];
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
        break;
      }
      case "update": {
        emitUpdate(envelope.data as UpdatePayload);
        break;
      }
      case "audit_log":
        // Reserved — no backend writer publishes this yet (design.md §15 item 4).
        break;
      default:
        break; // unrecognized type — ignore rather than throw, matching server tolerance
    }
  }

  const client = new RealtimeClient({
    buildUrl: buildRealtimeUrl,
    onMessage: handleMessage,
    // No UI currently surfaces `status` anywhere, and the connect/reconnect
    // lifecycle is otherwise invisible (silent unless something goes wrong
    // loudly) — log transitions so "is the socket actually connecting" is
    // answerable without instrumenting call sites individually.
    onStatusChange: (status) => {
      set({ status });
    },
  });

  return {
    prefs: DEFAULT_PREFS,
    hasHydrated: false,
    setNotificationPref: (key, value) => {
      const next = { ...get().prefs, [key]: value };
      set({ prefs: next });
      save(next);
    },

    status: "disconnected",
    notifications: [],
    connect: () => client.connect(),
    disconnect: () => client.disconnect(),
    checkConnection: () => client.checkConnection(),
  };
});

export { subscribeToUpdates };
