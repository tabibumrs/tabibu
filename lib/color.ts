/**
 * Color helpers for deriving theme-aware variants from a design-system
 * token's *live* value (`useThemeColor("primary")` etc.). Extracted from
 * `components/settings/theme-preview-card.tsx`, the first place this exact
 * recipe was needed; shared here so a second consumer (the avatar gradient,
 * `components/ui/avatar/avatar-gradient.ts`) doesn't hand-copy it.
 *
 * global.css/lib/theme.ts author every color token as `hsl(h s% l%)`, but
 * that is never what actually comes back at runtime: uniwind's web
 * `useCSSVariable` reads the custom property via `getComputedStyle` and
 * pipes it through `culori`'s `formatColor`, which always returns a **hex**
 * string (`#16a34a`) regardless of the source syntax
 * (node_modules/uniwind/src/core/web/{getWebStyles,formatColor}.ts) — native
 * returns the original source string as authored instead. `parseHsl` below
 * has to handle both, or it silently falls back to the brand-violet default
 * on every web render (confirmed live: a mint/green accent still rendered a
 * violet avatar gradient, because the old hsl-only regex never matched the
 * hex string web actually hands back).
 */

export interface Hsl {
  h: number;
  s: number;
  l: number;
}

const FALLBACK: Hsl = { h: 262, s: 83, l: 58 }; // brand violet

/** `#rgb` / `#rrggbb` / `#rrggbbaa` → HSL, or `null` if it isn't hex. */
function hexToHsl(value: string): Hsl | null {
  const m = value.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i);
  if (!m) return null;
  const raw =
    m[1].length === 3
      ? m[1]
          .split("")
          .map((c) => c + c)
          .join("")
      : m[1];
  const r = parseInt(raw.slice(0, 2), 16) / 255;
  const g = parseInt(raw.slice(2, 4), 16) / 255;
  const b = parseInt(raw.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: Math.round(l * 100) };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: Math.round(h * 60), s: Math.round(s * 100), l: Math.round(l * 100) };
}

/** `hsl(h s% l%)` (space- or comma-separated) → HSL, or `null`. */
function hslStringToHsl(value: string): Hsl | null {
  const m = value.match(/hsl\(\s*([\d.]+)[,\s]+([\d.]+)%[,\s]+([\d.]+)%/i);
  return m ? { h: Number(m[1]), s: Number(m[2]), l: Number(m[3]) } : null;
}

/** Falls back to the brand violet only when `value` matches neither format
 * this app's tokens actually resolve to (hex on web, hsl(...) on native). */
export function parseHsl(value: string): Hsl {
  return hexToHsl(value) ?? hslStringToHsl(value) ?? FALLBACK;
}

export function hsl(h: number, s: number, l: number, a = 1): string {
  // Legacy comma `hsla()` for the alpha form: React Native's colour parser
  // (web included) drops the modern `hsl(h s l / a)` syntax silently.
  return a < 1
    ? `hsla(${h}, ${s}%, ${l}%, ${a})`
    : `hsl(${h} ${s}% ${Math.max(0, Math.min(100, l))}%)`;
}

/**
 * `color` at `alpha` (0–1). Theme tokens resolve to hex on web but
 * `hsl(...)` on native, so appending a hex alpha (`${color}26`) only works on
 * web — this goes through HSL and works for both.
 */
export function withAlpha(color: string, alpha: number): string {
  const { h, s, l } = parseHsl(color);
  return hsl(h, s, l, alpha);
}
