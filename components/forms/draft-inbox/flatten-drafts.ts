import type { DraftEntry } from "@/store/drafts-store";

export type DraftListRow =
  | { kind: "header"; label: string }
  | { kind: "entry"; moduleKey: string; entry: DraftEntry };

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** "Today" / "Yesterday" / "Aug 5" (year only if not this year) — local
 * calendar-day boundaries, not a raw 24h diff, so 11pm yesterday reads
 * "Yesterday" even though it's under 24h old. */
function dayLabel(unixSeconds: number, now: Date): string {
  const then = new Date(unixSeconds * 1000);
  const diffDays = Math.round(
    (startOfDay(now) - startOfDay(then)) / MS_PER_DAY,
  );
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return then.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: then.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}

/**
 * Flattens the drafts store's module→entries shape into a single,
 * newest-first list with a date-header row inserted whenever the day
 * changes — see draft-row.tsx for how each row kind renders. `moduleKey`
 * is carried on each entry row since DraftEntry itself doesn't know its
 * own module, but discardEntry(moduleKey, entryId) needs it.
 */
export function flattenDrafts(
  modules: Record<string, Record<string, DraftEntry>>,
  now = new Date(),
): DraftListRow[] {
  const entries = Object.entries(modules).flatMap(([moduleKey, byId]) =>
    Object.values(byId).map((entry) => ({ moduleKey, entry })),
  );
  entries.sort((a, b) => b.entry.updatedAt - a.entry.updatedAt);

  const rows: DraftListRow[] = [];
  let lastLabel: string | null = null;
  for (const { moduleKey, entry } of entries) {
    const label = dayLabel(entry.updatedAt, now);
    if (label !== lastLabel) {
      rows.push({ kind: "header", label });
      lastLabel = label;
    }
    rows.push({ kind: "entry", moduleKey, entry });
  }
  return rows;
}
