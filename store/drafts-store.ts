/**
 * Drafts store — generic, opaque, two-level "unsaved work" registry
 * (module → entries) so create/edit screens survive an app restart or
 * crashed tab, and a global "unsaved work" surface can group entries by
 * module. Screens should use hooks/use-draft.ts, not this store directly.
 */
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { asyncStorage } from "@/lib/async-storage";
import type { FormContext } from "@/types/forms";

export type DraftEntryType = "new" | "update";

export interface DraftEntry<T = unknown> {
  id: string;
  type: DraftEntryType;
  label: string;
  /** e.g. a patient's name — set once at save-time from
   * FormDefinition.describeContext(context) (see use-form-runtime.ts).
   * Optional — a draft with no meaningful context (e.g. patient
   * registration, before the patient exists) just omits it. */
  subtitle?: string;
  /** Route to push to when resuming a "screen"-presentation draft — see
   * lib/forms/runtime.ts's formScreenPath. Unused for "sheet" drafts
   * (formId/context below are what those resume through instead). */
  screen: string;
  formId: string;
  context: FormContext;
  /** Which host to resume into — mirrors FormDefinition.presentation at
   * save-time. Missing on a draft persisted before this field existed;
   * DraftRow treats that the same as "screen" (screen was always the only
   * presentation drafts could be saved from until now). */
  presentation?: "screen" | "sheet";
  data: T;
  /** Unix timestamp in seconds (not Date.now()'s milliseconds) — matches
   * the backend's own time.Now().Unix() convention. */
  updatedAt: number;
}

interface DraftsState {
  modules: Record<string, Record<string, DraftEntry>>;
  /** Denormalized, recomputed after every saveEntry/discardEntry — lets a
   * global indicator (components/forms/draft-inbox/) watch "does anything
   * exist" via a single cheap number comparison instead of re-flattening
   * `modules` on every store change just to answer that question. */
  totalCount: number;
  saveEntry: <T>(
    moduleKey: string,
    entry: Omit<DraftEntry<T>, "updatedAt">,
  ) => void;
  discardEntry: (moduleKey: string, entryId: string) => void;
  getEntry: <T>(moduleKey: string, entryId: string) => DraftEntry<T> | undefined;
}

function countEntries(modules: Record<string, Record<string, DraftEntry>>): number {
  return Object.values(modules).reduce(
    (n, entries) => n + Object.keys(entries).length,
    0,
  );
}

export const useDraftsStore = create<DraftsState>()(
  persist(
    (set, get) => ({
      modules: {},
      totalCount: 0,

      saveEntry: (moduleKey, entry) =>
        set((s) => {
          const modules = {
            ...s.modules,
            [moduleKey]: {
              ...s.modules[moduleKey],
              [entry.id]: {
                ...entry,
                updatedAt: Math.floor(Date.now() / 1000),
              },
            },
          };
          return { modules, totalCount: countEntries(modules) };
        }),

      discardEntry: (moduleKey, entryId) =>
        set((s) => {
          const entries = { ...s.modules[moduleKey] };
          delete entries[entryId];
          const modules = { ...s.modules, [moduleKey]: entries };
          return { modules, totalCount: countEntries(modules) };
        }),

      getEntry: <T,>(moduleKey: string, entryId: string) =>
        get().modules[moduleKey]?.[entryId] as DraftEntry<T> | undefined,
    }),
    {
      name: "tabibu-drafts",
      storage: createJSONStorage(() => asyncStorage),
      // Blobs persisted before `totalCount` existed rehydrate without it —
      // recompute here so the pill isn't wrongly hidden until the next
      // save/discard.
      onRehydrateStorage: () => (state) => {
        if (state) state.totalCount = countEntries(state.modules);
      },
    },
  ),
);
