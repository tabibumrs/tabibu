/**
 * Clinical store — observations, vitals, and visit notes.
 *
 * Mirrors the backend `clinical` + `visits` modules. `recordVitals` writes
 * to the vitals log; callers are responsible for also moving the queue entry
 * via queue-store's `attachVitals`.
 */
import { create } from "zustand";
import { getSessionClient } from "@/lib/api/session-client";
import { useSessionStore } from "@/store/session-store";
import { SDKError } from "@/lib/api/http-client";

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

export interface Vitals {
  bp?: string;
  hr?: string;
  temp?: string;
  rr?: string;
  spo2?: string;
  weight?: string;
  height?: string;
  painScore?: string;
}

export interface VitalsRecord extends Vitals {
  id: string;
  patientId: string;
  recordedAt: number;
}

/** A visit note authored from the patient chart workspace. */
export interface VisitNote {
  id: string;
  patientId: string;
  date: string;
  primaryDx?: string;
  secondaryDx?: string;
  note?: string;
  createdAt: number;
}

interface ClinicalState {
  vitals: VitalsRecord[];
  notes: VisitNote[];
  seq: number;
  recordVitals: (patientId: string, vitals: Vitals) => string;
  addVisitNote: (
    patientId: string,
    data: Omit<VisitNote, "id" | "patientId" | "createdAt">,
  ) => void;
}

const NOW = Date.now();

const SEED_VITALS: VitalsRecord[] = [
  {
    id: "v-1",
    patientId: "p-10487",
    recordedAt: NOW - 14 * 60000,
    bp: "128/70",
    hr: "98",
    rr: "18",
    temp: "38.0",
    spo2: "97",
  },
  {
    id: "v-2",
    patientId: "p-10487",
    recordedAt: NOW - 140 * 60000,
    bp: "106/66",
    hr: "102",
    rr: "20",
    temp: "38.3",
    spo2: "96",
  },
  {
    id: "v-3",
    patientId: "p-10483",
    recordedAt: NOW - 2 * 86400000,
    bp: "120/80",
    hr: "72",
    rr: "16",
    temp: "36.8",
    spo2: "99",
    weight: "82",
    height: "178",
  },
];

export const useClinicalStore = create<ClinicalState>((set, get) => ({
  vitals: SEED_VITALS,
  notes: [],
  seq: 10488,

  recordVitals: (patientId, vitals) => {
    const seq = get().seq + 1;
    const id = `v-${seq}`;
    set((s) => ({
      seq,
      vitals: [
        { id, patientId, recordedAt: Date.now(), ...vitals },
        ...s.vitals,
      ],
    }));
    return id;
  },

  addVisitNote: (patientId, data) => {
    const seq = get().seq + 1;
    set((s) => ({
      seq,
      notes: [
        { id: `n-${seq}`, patientId, createdAt: Date.now(), ...data },
        ...s.notes,
      ],
    }));
  },
}));
