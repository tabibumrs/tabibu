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
