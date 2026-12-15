/** Byte counts → "9.9 GB" / "512 MB" / "840 KB". */
export function formatBytes(bytes: number, digits = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** i;
  return `${value.toFixed(i === 0 ? 0 : digits)} ${units[i]}`;
}

/** Milliseconds → "850 ms" / "1.2 s" / "3 min" / "1 h". */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(s < 10 ? 1 : 0)} s`;
  const m = s / 60;
  if (m < 60) return `${Math.round(m)} min`;
  const h = m / 60;
  return `${h < 10 ? h.toFixed(1).replace(/\.0$/, "") : Math.round(h)} h`;
}

/** How long ago (or until, for a future time) — minute-grained, unlike
 * lib/format's day-grained relativeDate: "just now", "4 min ago", "in 2 h". */
export function timeFrom(iso?: string | null, now = Date.now()): string {
  if (!iso) return "—";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "—";
  const diff = t - now;
  const abs = Math.abs(diff);
  if (abs < 45_000) return diff > 0 ? "in a moment" : "just now";
  const label = formatDuration(abs);
  return diff > 0 ? `in ${label}` : `${label} ago`;
}

/** Since a start time → "3 d 4 h" / "5 h 12 min" / "8 min". */
export function uptime(startIso?: string | null, now = Date.now()): string {
  if (!startIso) return "—";
  const start = new Date(startIso).getTime();
  if (Number.isNaN(start)) return "—";
  const mins = Math.max(0, Math.floor((now - start) / 60000));
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return `${d} d ${h} h`;
  if (h > 0) return `${h} h ${m} min`;
  return `${m} min`;
}

/** Fraction → "62%"; whole-number percent unless under 10. */
export function formatPct(pct: number): string {
  if (!Number.isFinite(pct)) return "—";
  return pct < 10 ? `${pct.toFixed(1)}%` : `${Math.round(pct)}%`;
}
