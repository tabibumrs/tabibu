import type { SelectOption } from "@/components/ui/select";

/** Bookable start times — every 15 minutes across clinic hours. */
export const TIME_OPTIONS: SelectOption[] = (() => {
  const out: SelectOption[] = [];
  for (let h = 7; h <= 19; h++) {
    for (const m of [0, 15, 30, 45]) {
      if (h === 19 && m > 0) break;
      const value = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      const d = new Date(2000, 0, 1, h, m);
      out.push({
        value,
        label: d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }),
      });
    }
  }
  return out;
})();

export const DURATION_OPTIONS: SelectOption[] = [15, 30, 45, 60, 90].map((m) => ({
  value: String(m),
  label: m < 60 ? `${m} min` : `${m / 60} h${m % 60 ? ` ${m % 60} min` : ""}`,
}));

/** A date field's value — a Date live, a string once a draft round-trips. */
export type DateValue = Date | string | undefined;

/** Combines a date field's day and an "HH:MM" slot into an ISO timestamp
 * in the device's local time zone. Null when either half is missing. */
export function combineDateTime(date: DateValue, time: string | undefined): string | null {
  if (!date || !time) return null;
  const day = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(day.getTime())) return null;
  const [h, m] = time.split(":").map(Number);
  const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
  return at.toISOString();
}

/** The "HH:MM" slot an ISO timestamp falls on, rounded down to 15 min. */
export function timeSlotOf(iso: string): string {
  const d = new Date(iso);
  const m = Math.floor(d.getMinutes() / 15) * 15;
  return `${String(d.getHours()).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
