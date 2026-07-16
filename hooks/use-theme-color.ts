import { useCSSVariable } from "uniwind";
import { useColorScheme } from "@/hooks/use-color-scheme";

/** Every semantic color token defined in global.css's `:root { --color-* }`. */
export type ColorToken =
  | "background"
  | "foreground"
  | "card"
  | "card-foreground"
  | "muted"
  | "muted-foreground"
  | "border"
  | "input"
  | "primary"
  | "primary-foreground"
  | "primary-hover"
  | "ring"
  | "accent"
  | "accent-foreground"
  | "secondary"
  | "secondary-foreground"
  | "success"
  | "success-foreground"
  | "success-soft"
  | "warning"
  | "warning-foreground"
  | "warning-soft"
  | "danger"
  | "danger-foreground"
  | "danger-soft"
  | "info"
  | "info-foreground"
  | "info-soft"
  | "neutral"
  | "neutral-foreground"
  | "neutral-soft"
  | "destructive"
  | "destructive-foreground";

/**
 * Resolves a Tabibu design-system color token (global.css's `--color-*`
 * custom properties) to its live value for the current theme — for native
 * color props (IconSymbol, Svg stroke/fill, ActivityIndicator) that can't
 * consume a Tailwind className directly. Everything else should just use
 * `className="text-primary"` etc. as normal.
 *
 * Reactive: re-resolves automatically when the theme changes (light/dark
 * today; any theme Uniwind.setTheme is given later — see app/_layout.tsx —
 * since this reads the live CSS variable rather than a hardcoded mirror).
 *
 * `overrides` lets one instance opt out of the theme default for a specific
 * mode (e.g. a light-on-dark badge that must stay legible regardless of
 * theme) — mirrors the old per-component lightColor/darkColor props.
 *
 * @example useThemeColor("muted-foreground")
 * @example useThemeColor("foreground", { light: lightColor, dark: darkColor })
 */
export function useThemeColor(
  token: ColorToken,
  overrides?: { light?: string; dark?: string },
): string {
  const scheme = useColorScheme() ?? "light";
  const resolved = useCSSVariable(`--color-${token}`);
  const override = overrides?.[scheme];
  if (override) return override;
  return typeof resolved === "string" ? resolved : "";
}
