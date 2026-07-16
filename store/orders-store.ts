/**
 * Orders store — clinical orders (lab, drug, imaging, procedures).
 *
 * Mirrors the backend `orders` module. Pharmacy and laboratory modules read
 * from this store, filtering by `kind`.
 */
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError } from "@/lib/api/http-client";
import type { Priority } from "./patients-store";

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

export type OrderKind = "lab" | "drug" | "imaging";
export type OrderStatus = "ordered" | "in_progress" | "completed" | "cancelled";

/** Forward path only — `cancelled` is a terminal off-path state (rejected). */
export const ORDER_STATUS_ORDER: OrderStatus[] = [
  "ordered",
  "in_progress",
  "completed",
];

export interface ClinicalOrder {
  id: string;
  patientId: string;
  kind: OrderKind;
  name: string;
  orderNumber: string;
  status: OrderStatus;
  priority: Priority;
  createdAt: number;
  instructions?: string;
}

interface OrdersState {
  orders: ClinicalOrder[];
  addOrder: (patientId: string, kind: OrderKind, name: string, priority?: Priority) => string;
  advanceOrder: (orderId: string) => void;
  rejectOrder: (orderId: string) => void;
}

const NOW = Date.now();

const SEED_ORDERS: ClinicalOrder[] = [
  { id: "o-1", patientId: "p-10487", kind: "lab", name: "Complete blood count", orderNumber: "ORD-1110", status: "in_progress", priority: "not_urgent", createdAt: NOW - 47 * 60000 },
  { id: "o-2", patientId: "p-10482", kind: "lab", name: "Basic metabolic panel", orderNumber: "ORD-1108", status: "ordered", priority: "not_urgent", createdAt: NOW - 120 * 60000 },
  { id: "o-3", patientId: "p-10483", kind: "imaging", name: "Shoulder X-ray (left)", orderNumber: "ORD-1107", status: "completed", priority: "not_urgent", createdAt: NOW - 1440 * 60000 },
  { id: "o-4", patientId: "p-10483", kind: "drug", name: "Ibuprofen 400mg — 1 tab TDS", orderNumber: "RX-2204", status: "ordered", priority: "not_urgent", createdAt: NOW - 30 * 60000 },
  { id: "o-5", patientId: "p-10486", kind: "drug", name: "Paracetamol 1g — 1 tab QDS", orderNumber: "RX-2203", status: "in_progress", priority: "urgent", createdAt: NOW - 75 * 60000 },
];

let _seq = 10488;

function nextOrderStatus(status: OrderStatus): OrderStatus {
  const i = ORDER_STATUS_ORDER.indexOf(status);
  return ORDER_STATUS_ORDER[Math.min(i + 1, ORDER_STATUS_ORDER.length - 1)];
}

export const useOrdersStore = create<OrdersState>((set) => ({
  orders: SEED_ORDERS,

  addOrder: (patientId, kind, name, priority = "not_urgent") => {
    _seq += 1;
    const id = `o-${_seq}`;
    const prefix = kind === "drug" ? "RX" : "ORD";
    set((s) => ({
      orders: [
        {
          id,
          patientId,
          kind,
          name,
          orderNumber: `${prefix}-${_seq}`,
          status: "ordered",
          priority,
          createdAt: Date.now(),
        },
        ...s.orders,
      ],
    }));
    return id;
  },

  advanceOrder: (orderId) =>
    set((s) => ({
      orders: s.orders.map((o) =>
        o.id === orderId ? { ...o, status: nextOrderStatus(o.status) } : o,
      ),
    })),

  rejectOrder: (orderId) =>
    set((s) => ({
      orders: s.orders.map((o) =>
        o.id === orderId ? { ...o, status: "cancelled" } : o,
      ),
    })),
}));
