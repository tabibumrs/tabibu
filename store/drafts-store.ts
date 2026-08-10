/**
 * Drafts store — a generic, opaque, two-level "unsaved work" registry
 * (module → entries), so any multi-step create/edit screen (registration
 * today, others later — clinical notes, etc.) can persist in-progress work
 * without losing it to an app restart or a crashed web tab, and so a
 * global "you have unsaved work" surface (components/forms/draft-inbox/)
 * can group by module and list each pending entry underneath. See
 * hooks/use-draft.ts for the screen-facing API — screens should use that
 * hook, not this store directly.
 */
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { asyncStorage } from "@/lib/async-storage";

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
  screen: string;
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
      // A blob persisted before `totalCount` existed rehydrates with
      // `modules` populated but no `totalCount` key — recompute it here
      // rather than trusting the merge, so drafts saved before this field
      // was added don't leave the pill wrongly hidden until the next
      // save/discard.
      onRehydrateStorage: () => (state) => {
        if (state) state.totalCount = countEntries(state.modules);
      },
    },
  ),
);
