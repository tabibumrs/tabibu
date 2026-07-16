/**
 * Queue store — patient workflow stage machine.
 *
 * Mirrors the triage/visits workflow: register → waiting → triage → ready
 * for consult → in consult → labs → pharmacy → completed.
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

export type Stage =
  | "waiting"
  | "triage"
  | "ready_for_consult"
  | "in_consult"
  | "labs"
  | "pharmacy"
  | "completed";

export type Vitals = {
  bp?: string;
  hr?: string;
  temp?: string;
  rr?: string;
  spo2?: string;
  weight?: string;
  height?: string;
  painScore?: string;
};

export interface QueueEntry {
  id: string;
  patientId: string;
  stage: Stage;
  priority: Priority;
  ticket: string;
  service: string;
  createdAt: number;
  vitals?: Vitals;
}

/** Ordered stages — `advanceStage` walks this list. */
export const STAGE_ORDER: Stage[] = [
  "waiting",
  "triage",
  "ready_for_consult",
  "in_consult",
  "labs",
  "pharmacy",
  "completed",
];

export const STAGE_LABEL: Record<Stage, string> = {
  waiting: "Waiting",
  triage: "In Triage",
  ready_for_consult: "Ready for Consult",
  in_consult: "In Consultation",
  labs: "Labs",
  pharmacy: "Pharmacy",
  completed: "Completed",
};

interface QueueState {
  queue: QueueEntry[];
  enqueue: (patientId: string, priority: Priority, service?: string, seq?: number) => string;
  advanceStage: (entryId: string) => void;
  setStage: (entryId: string, stage: Stage) => void;
  setPriority: (entryId: string, priority: Priority) => void;
  removeFromQueue: (entryId: string) => void;
  attachVitals: (entryId: string, vitals: Vitals, moveTo?: Stage) => void;
}

const NOW = Date.now();

const SEED_QUEUE: QueueEntry[] = [
  {
    id: "q-1",
    patientId: "p-10484",
    stage: "waiting",
    priority: "not_urgent",
    ticket: "A-014",
    service: "Outpatient Consultation",
    createdAt: NOW - 63 * 60000,
  },
  {
    id: "q-2",
    patientId: "p-10487",
    stage: "triage",
    priority: "urgent",
    ticket: "A-013",
    service: "Outpatient Consultation",
    createdAt: NOW - 99 * 60000,
  },
];

function nextStage(stage: Stage): Stage {
  const i = STAGE_ORDER.indexOf(stage);
  return STAGE_ORDER[Math.min(i + 1, STAGE_ORDER.length - 1)];
}

export const useQueueStore = create<QueueState>((set) => ({
  queue: SEED_QUEUE,

  enqueue: (patientId, priority, service = "Outpatient Consultation", seq) => {
    const id = seq ? `q-${seq}` : `q-${Date.now()}`;
    const ticket = seq ? `A-${String(seq).slice(-3)}` : `A-${String(Date.now()).slice(-3)}`;
    set((s) => ({
      queue: [
        ...s.queue,
        { id, patientId, stage: "waiting", priority, ticket, service, createdAt: Date.now() },
      ],
    }));
    return id;
  },

  advanceStage: (entryId) =>
    set((s) => ({
      queue: s.queue.map((e) =>
        e.id === entryId ? { ...e, stage: nextStage(e.stage) } : e,
      ),
    })),

  setStage: (entryId, stage) =>
    set((s) => ({
      queue: s.queue.map((e) => (e.id === entryId ? { ...e, stage } : e)),
    })),

  setPriority: (entryId, priority) =>
    set((s) => ({
      queue: s.queue.map((e) => (e.id === entryId ? { ...e, priority } : e)),
    })),

  removeFromQueue: (entryId) =>
    set((s) => ({ queue: s.queue.filter((e) => e.id !== entryId) })),

  attachVitals: (entryId, vitals, moveTo) =>
    set((s) => ({
      queue: s.queue.map((e) =>
        e.id === entryId
          ? { ...e, vitals, stage: moveTo ?? "ready_for_consult" }
          : e,
      ),
    })),
}));
