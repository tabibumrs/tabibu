/** Small display helpers shared across clinic screens. */

export function initials(given?: string, family?: string): string {
  const a = given?.trim()?.[0] ?? "";
  const b = family?.trim()?.[0] ?? "";
  return (a + b).toUpperCase() || "?";
}

export function fullName(given?: string, family?: string): string {
  return [given, family].filter(Boolean).join(" ").trim() || "Unknown";
}

/** "Family, Given" — registry display order. */
export function listName(given?: string, family?: string): string {
  if (family && given) return `${family}, ${given}`;
  return fullName(given, family);
}

export function ageFromBirthdate(iso?: string | null): number | null {
  if (!iso) return null;
  const dob = new Date(iso);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
  return age;
}

export function formatDate(iso?: string | null): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Never";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** "2 days ago", "about 2 months ago", "Never". */
export function relativeDate(iso?: string | null): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Never";
  const diffMs = Date.now() - d.getTime();
  const day = 24 * 60 * 60 * 1000;
  const days = Math.round(diffMs / day);
  if (days <= 0) return "Today";
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  const months = Math.round(days / 30);
  if (months < 12) return `about ${months} month${months > 1 ? "s" : ""} ago`;
  const years = Math.round(days / 365);
  return `about ${years} year${years > 1 ? "s" : ""} ago`;
}

/** Minutes-since helper for queue wait times → "1h 03m" / "12m". */
export function waitSince(ts: number): string {
  const mins = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

/** "14s", "12m", or a 24h clock time ("14:32") once past an hour — the
 * per-row time *within* a date-grouped section (see
 * components/forms/draft-inbox/flatten-drafts.ts's own `dayLabel`, which
 * handles "how many days ago" once, in a section header, rather than
 * repeating "N days ago" on every row — this function only needs
 * same-day-relative precision). Takes `unixSeconds` (matching
 * DraftEntry.updatedAt) and an injectable `nowMs` so a caller can re-run
 * this every tick without the function reading the clock itself. */
export function relativeTimeFromNow(unixSeconds: number, nowMs = Date.now()): string {
  if (!unixSeconds || unixSeconds <= 0) return "";
  const thenMs = unixSeconds * 1000;
  const diffSeconds = Math.max(0, Math.floor((nowMs - thenMs) / 1000));
  if (diffSeconds < 60) return `${diffSeconds}s`;
  const minutes = Math.floor(diffSeconds / 60);
  if (minutes < 60) return `${minutes}m`;
  return new Date(thenMs).toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "1.2 MB", "340 KB", "812 B". */
export function formatBytes(bytes?: number | null): string {
  if (bytes == null || !Number.isFinite(bytes)) return "";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

/** "1,240", "12.4K", "1.2M" — for headline figures that must stay short. */
export function formatCompact(value: number): string {
  if (Math.abs(value) < 10000) return Math.round(value).toLocaleString();
  return new Intl.NumberFormat(undefined, {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

/** "2h 15m", "45m", "3d 4h" — a wait or duration in minutes. */
export function formatMinutes(mins: number): string {
  if (!Number.isFinite(mins) || mins <= 0) return "0m";
  const m = Math.round(mins);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}
