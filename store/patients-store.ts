/**
 * Patients store — patient registry and demographic state.
 *
 * Mirrors the backend `patients` + `persons` modules. Field names echo the
 * SQL schema so this maps cleanly onto the real API later.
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

export type PatientStatus = "new" | "active" | "inactive" | "incomplete";
export type Sex = "male" | "female" | "other" | "unknown";
export type Priority = "emergency" | "urgent" | "not_urgent";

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

interface PatientsState {
  patients: ClinicPatient[];
  seq: number;
  registerPatient: (input: RegisterInput) => { patientId: string; seq: number };
  patientById: (id: string) => ClinicPatient | undefined;
  startVisit: (patientId: string) => void;
  endVisit: (patientId: string) => void;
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

export const usePatientsStore = create<PatientsState>((set, get) => ({
  patients: SEED_PATIENTS,
  seq: 10488,

  registerPatient: (input) => {
    const seq = get().seq + 1;
    const patientId = `p-${seq}`;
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
    set((s) => ({ seq, patients: [patient, ...s.patients] }));
    return { patientId, seq };
  },

  patientById: (id) => get().patients.find((p) => p.id === id),

  startVisit: (patientId) =>
    set((s) => ({
      patients: s.patients.map((p) =>
        p.id === patientId
          ? { ...p, hasActiveVisit: true, lastVisit: new Date().toISOString() }
          : p,
      ),
    })),

  endVisit: (patientId) =>
    set((s) => ({
      patients: s.patients.map((p) =>
        p.id === patientId ? { ...p, hasActiveVisit: false } : p,
      ),
    })),
}));
