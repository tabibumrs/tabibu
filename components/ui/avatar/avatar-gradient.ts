import { useMemo } from "react";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useThemeMode } from "@/hooks/use-theme";
import { parseHsl, hsl } from "@/lib/color";

/**
 * Theme-derived 2-stop gradient for a `variant="people"` Avatar with no
 * photo — one shared recipe for every no-photo avatar in the app, not
 * hashed per person (matching iOS Contacts' own single default gradient,
 * not a WhatsApp/Telegram per-contact color — "this gradient," "the chosen
 * gradient," singular).
 *
 * Light mode: soft, desaturated, mostly-neutral gray with a hint of the
 * theme's primary hue. Dark mode: a deeper, more saturated version of the
 * same hue. Both derived from `useThemeColor("primary")` via the same
 * HSL-shift recipe `lib/color.ts` already provides.
 *
 * `shifted` (used by the person-detail screen's large avatar) nudges the
 * hue/lightness slightly from the same base — "the same chosen gradient…
 * with the gradient steps slightly shifted," not a second, unrelated
 * palette.
 */
export function useAvatarGradientColors(shifted = false): [string, string] {
  const primary = useThemeColor("primary");
  const { mode } = useThemeMode();

  return useMemo(() => {
    const { h, s, l } = parseHsl(primary);
    const hueShift = shifted ? 8 : 0;

    if (mode === "dark") {
      return [
        hsl(h + hueShift, Math.min(s, 70), Math.max(l - 22, 12)),
        hsl(
          h + hueShift,
          Math.min(s + 5, 90),
          Math.min(l + (shifted ? 6 : 0), 58),
        ),
      ];
    }
    return [
      hsl(h + hueShift, Math.max(s - 55, 8), Math.min(l + 30, 92)),
      hsl(
        h + hueShift,
        Math.max(s - 35, 15),
        Math.max(l - (shifted ? 2 : 8), 55),
      ),
    ];
  }, [primary, mode, shifted]);
}

/** The gradient's single most representative tone — for contexts that can
 * only take one color, not a multi-stop fill (e.g. `Glass`'s own `tint`). */
export function useAvatarGradientTint(shifted = false): string {
  const [, deep] = useAvatarGradientColors(shifted);
  return deep;
}
