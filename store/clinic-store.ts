/**
 * Clinic store — the prototype's patient + queue state machine (design.md §9).
 *
 * Models the OpenMRS-style flow without a backend: register → queue (waiting) →
 * triage (vitals) → ready for consult → in consult → completed. Field names
 * echo the SQL schema (mrn, sex, priority, vitals, stage) so this maps cleanly
 * onto the real API later. Seeded with the patients from the design comps.
 */
import { create } from "zustand";

export type Stage =
  | "waiting"
  | "triage"
  | "ready_for_consult"
  | "in_consult"
  | "labs"
  | "pharmacy"
  | "completed";

export type Priority = "emergency" | "urgent" | "not_urgent";
export type PatientStatus = "new" | "active" | "inactive" | "incomplete";
export type Sex = "male" | "female" | "other" | "unknown";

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

/** Field bag captured by the vitals form (echoes the schema `vitals` columns). */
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

/** A persisted vitals reading for a patient (one row in the vitals history). */
export interface VitalsRecord extends Vitals {
  id: string;
  patientId: string;
  recordedAt: number;
}

/** A visit note authored from the patient chart workspace (schema `clinical_documents`). */
export interface VisitNote {
  id: string;
  patientId: string;
  date: string;
  primaryDx?: string;
  secondaryDx?: string;
  note?: string;
  createdAt: number;
}

export interface ClinicPatient {
  id: string;
  mrn: string;
  givenName: string;
  familyName: string;
  sex: Sex;
  birthdate?: string | null;
  phone?: string;
  email?: string;
  address?: string;
  status: PatientStatus;
  complaint?: string;
  lastVisit?: string | null;
  hasActiveVisit?: boolean;
}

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

/** Generic order spine (schema `orders`) — lab/drug/imaging differ only by kind. */
export type OrderKind = "lab" | "drug" | "imaging";
export type OrderStatus = "ordered" | "in_progress" | "completed" | "cancelled";

/** Forward path only — `cancelled` is a terminal off-path state (rejected). */
export const ORDER_STATUS_ORDER: OrderStatus[] = ["ordered", "in_progress", "completed"];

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

export interface RegisterInput {
  givenName: string;
  familyName: string;
  sex: Sex;
  birthdate?: string | null;
  phone?: string;
  email?: string;
  complaint?: string;
  priority: Priority;
}

interface ClinicState {
  patients: ClinicPatient[];
  queue: QueueEntry[];
  orders: ClinicalOrder[];
  vitals: VitalsRecord[];
  notes: VisitNote[];
  seq: number;

  registerPatient: (input: RegisterInput) => { patientId: string; entryId: string };
  enqueue: (patientId: string, priority: Priority, service?: string) => string;
  advanceStage: (entryId: string) => void;
  setStage: (entryId: string, stage: Stage) => void;
  setPriority: (entryId: string, priority: Priority) => void;
  removeFromQueue: (entryId: string) => void;

  /** Record a vitals reading; optionally attach to a queue entry and move it. */
  recordVitals: (
    patientId: string,
    vitals: Vitals,
    opts?: { queueEntryId?: string; moveTo?: Stage },
  ) => void;

  addOrder: (patientId: string, kind: OrderKind, name: string, priority?: Priority) => string;
  advanceOrder: (orderId: string) => void;
  rejectOrder: (orderId: string) => void;

  addVisitNote: (patientId: string, data: Omit<VisitNote, "id" | "patientId" | "createdAt">) => void;

  startVisit: (patientId: string) => void;
  endVisit: (patientId: string) => void;

  patientById: (id: string) => ClinicPatient | undefined;
}

const NOW = Date.now();
const daysAgo = (n: number) => new Date(NOW - n * 86400000).toISOString();

const SEED_PATIENTS: ClinicPatient[] = [
  {
    id: "p-10483",
    mrn: "ORT-10483",
    givenName: "Marcus",
    familyName: "Aurelius",
    sex: "male",
    birthdate: "1981-06-24",
    phone: "(555) 987-6543",
    email: "marcus@example.com",
    address: "456 Roman Way, Rome",
    status: "new",
    complaint: "Left shoulder impingement",
    lastVisit: daysAgo(2),
  },
  {
    id: "p-10487",
    mrn: "ORT-10487",
    givenName: "Ada",
    familyName: "Lovelace",
    sex: "female",
    birthdate: "1992-12-10",
    phone: "(555) 111-2222",
    status: "active",
    complaint: "Wrist pain",
    lastVisit: daysAgo(5),
  },
  {
    id: "p-10482",
    mrn: "ORT-10482",
    givenName: "Eleanor",
    familyName: "Rigby",
    sex: "female",
    birthdate: "1958-03-02",
    phone: "(555) 123-4567",
    status: "active",
    complaint: "Knee osteoarthritis",
    lastVisit: daysAgo(12),
  },
  {
    id: "p-10486",
    mrn: "ORT-10486",
    givenName: "Grace",
    familyName: "Hopper",
    sex: "female",
    birthdate: "1951-12-09",
    phone: "(555) 654-3210",
    status: "active",
    complaint: "Hip review",
    lastVisit: daysAgo(45),
  },
  {
    id: "p-10485",
    mrn: "ORT-10485",
    givenName: "Alan",
    familyName: "Turing",
    sex: "male",
    birthdate: "1944-06-23",
    phone: "(555) 321-0987",
    status: "inactive",
    complaint: "Post-op follow-up",
    lastVisit: daysAgo(400),
  },
  {
    id: "p-10484",
    mrn: "ORT-10484",
    givenName: "Joan",
    familyName: "Arc",
    sex: "female",
    birthdate: "1997-06-24",
    phone: "(555) 456-7890",
    status: "incomplete",
    complaint: "Routine follow-up",
    lastVisit: null,
  },
];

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

const SEED_ORDERS: ClinicalOrder[] = [
  { id: "o-1", patientId: "p-10487", kind: "lab", name: "Complete blood count", orderNumber: "ORD-1110", status: "in_progress", priority: "not_urgent", createdAt: NOW - 47 * 60000 },
  { id: "o-2", patientId: "p-10482", kind: "lab", name: "Basic metabolic panel", orderNumber: "ORD-1108", status: "ordered", priority: "not_urgent", createdAt: NOW - 120 * 60000 },
  { id: "o-3", patientId: "p-10483", kind: "imaging", name: "Shoulder X-ray (left)", orderNumber: "ORD-1107", status: "completed", priority: "not_urgent", createdAt: NOW - 1440 * 60000 },
  { id: "o-4", patientId: "p-10483", kind: "drug", name: "Ibuprofen 400mg — 1 tab TDS", orderNumber: "RX-2204", status: "ordered", priority: "not_urgent", createdAt: NOW - 30 * 60000 },
  { id: "o-5", patientId: "p-10486", kind: "drug", name: "Paracetamol 1g — 1 tab QDS", orderNumber: "RX-2203", status: "in_progress", priority: "urgent", createdAt: NOW - 75 * 60000 },
];

const SEED_VITALS: VitalsRecord[] = [
  { id: "v-1", patientId: "p-10487", recordedAt: NOW - 14 * 60000, bp: "128/70", hr: "98", rr: "18", temp: "38.0", spo2: "97" },
  { id: "v-2", patientId: "p-10487", recordedAt: NOW - 140 * 60000, bp: "106/66", hr: "102", rr: "20", temp: "38.3", spo2: "96" },
  { id: "v-3", patientId: "p-10483", recordedAt: NOW - 2 * 86400000, bp: "120/80", hr: "72", rr: "16", temp: "36.8", spo2: "99", weight: "82", height: "178" },
];

function nextStage(stage: Stage): Stage {
  const i = STAGE_ORDER.indexOf(stage);
  return STAGE_ORDER[Math.min(i + 1, STAGE_ORDER.length - 1)];
}

function nextOrderStatus(status: OrderStatus): OrderStatus {
  const i = ORDER_STATUS_ORDER.indexOf(status);
  return ORDER_STATUS_ORDER[Math.min(i + 1, ORDER_STATUS_ORDER.length - 1)];
}

export const useClinicStore = create<ClinicState>((set, get) => ({
  patients: SEED_PATIENTS,
  queue: SEED_QUEUE,
  orders: SEED_ORDERS,
  vitals: SEED_VITALS,
  notes: [],
  seq: 10488,

  registerPatient: (input) => {
    const seq = get().seq + 1;
    const patientId = `p-${seq}`;
    const entryId = `q-${seq}`;
    const patient: ClinicPatient = {
      id: patientId,
      mrn: `ORT-${seq}`,
      givenName: input.givenName,
      familyName: input.familyName,
      sex: input.sex,
      birthdate: input.birthdate ?? null,
      phone: input.phone,
      email: input.email,
      status: "new",
      complaint: input.complaint,
      lastVisit: new Date().toISOString(),
    };
    const entry: QueueEntry = {
      id: entryId,
      patientId,
      stage: "waiting",
      priority: input.priority,
      ticket: `A-${String(seq).slice(-3)}`,
      service: "Outpatient Consultation",
      createdAt: Date.now(),
    };
    set((s) => ({
      seq,
      patients: [patient, ...s.patients],
      queue: [...s.queue, entry],
    }));
    return { patientId, entryId };
  },

  enqueue: (patientId, priority, service = "Outpatient Consultation") => {
    const seq = get().seq + 1;
    const entryId = `q-${seq}`;
    set((s) => ({
      seq,
      queue: [
        ...s.queue,
        {
          id: entryId,
          patientId,
          stage: "waiting",
          priority,
          ticket: `A-${String(seq).slice(-3)}`,
          service,
          createdAt: Date.now(),
        },
      ],
    }));
    return entryId;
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

  recordVitals: (patientId, vitals, opts) => {
    const seq = get().seq + 1;
    set((s) => ({
      seq,
      vitals: [
        { id: `v-${seq}`, patientId, recordedAt: Date.now(), ...vitals },
        ...s.vitals,
      ],
      queue: opts?.queueEntryId
        ? s.queue.map((e) =>
            e.id === opts.queueEntryId
              ? { ...e, vitals, stage: opts.moveTo ?? "ready_for_consult" }
              : e,
          )
        : s.queue,
    }));
  },

  addOrder: (patientId, kind, name, priority = "not_urgent") => {
    const seq = get().seq + 1;
    const orderId = `o-${seq}`;
    const prefix = kind === "drug" ? "RX" : "ORD";
    set((s) => ({
      seq,
      orders: [
        {
          id: orderId,
          patientId,
          kind,
          name,
          orderNumber: `${prefix}-${seq}`,
          status: "ordered",
          priority,
          createdAt: Date.now(),
        },
        ...s.orders,
      ],
    }));
    return orderId;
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

  addVisitNote: (patientId, data) => {
    const seq = get().seq + 1;
    set((s) => ({
      seq,
      notes: [{ id: `n-${seq}`, patientId, createdAt: Date.now(), ...data }, ...s.notes],
    }));
  },

  startVisit: (patientId) =>
    set((s) => ({
      patients: s.patients.map((p) =>
        p.id === patientId ? { ...p, hasActiveVisit: true, lastVisit: new Date().toISOString() } : p,
      ),
    })),

  endVisit: (patientId) =>
    set((s) => ({
      patients: s.patients.map((p) =>
        p.id === patientId ? { ...p, hasActiveVisit: false } : p,
      ),
    })),

  patientById: (id) => get().patients.find((p) => p.id === id),
}));
