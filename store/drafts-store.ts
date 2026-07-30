/**
 * Drafts store — a generic, opaque, two-level "unsaved work" registry
 * (module → entries), so any multi-step create/edit screen (registration
 * today, others later — clinical notes, etc.) can persist in-progress work
 * without losing it to an app restart or a crashed web tab, and so a future
 * global "you have unsaved work" surface can group by module and list each
 * pending entry underneath. See hooks/use-draft.ts for the screen-facing
 * API — screens should use that hook, not this store directly.
 */
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { asyncStorage } from "@/lib/async-storage";

/** "new" = creating something that doesn't exist yet (e.g. registration);
 * "update" = mid-edit on an existing record (entryId is that record's own
 * id) — kept distinct so a future resume-UI can label/route them
 * differently ("Continue registering…" vs "Continue editing…"). */
export type DraftEntryType = "new" | "update";

export interface DraftEntry<T = unknown> {
  /** Stable key within the module — e.g. "registration" for a "new" draft,
   * or the record's own id for an "update" draft. */
  id: string;
  type: DraftEntryType;
  /** Human-readable, for a future "Resume drafts" list. */
  label: string;
  /** Route to navigate to in order to resume this entry. */
  screen: string;
  /** Opaque payload — this store knows nothing about its shape. */
  data: T;
  updatedAt: number;
}

interface DraftsState {
  modules: Record<string, Record<string, DraftEntry>>;
  saveEntry: <T>(
    moduleKey: string,
    entry: Omit<DraftEntry<T>, "updatedAt">,
  ) => void;
  discardEntry: (moduleKey: string, entryId: string) => void;
  getEntry: <T>(moduleKey: string, entryId: string) => DraftEntry<T> | undefined;
}

export const useDraftsStore = create<DraftsState>()(
  persist(
    (set, get) => ({
      modules: {},

      saveEntry: (moduleKey, entry) =>
        set((s) => ({
          modules: {
            ...s.modules,
            [moduleKey]: {
              ...s.modules[moduleKey],
              [entry.id]: { ...entry, updatedAt: Date.now() },
            },
          },
        })),

      discardEntry: (moduleKey, entryId) =>
        set((s) => {
          const entries = { ...s.modules[moduleKey] };
          delete entries[entryId];
          return { modules: { ...s.modules, [moduleKey]: entries } };
        }),

      getEntry: <T,>(moduleKey: string, entryId: string) =>
        get().modules[moduleKey]?.[entryId] as DraftEntry<T> | undefined,
    }),
    {
      name: "tabibu-drafts",
      storage: createJSONStorage(() => asyncStorage),
    },
  ),
);
