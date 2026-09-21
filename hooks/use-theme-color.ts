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
 * Resolves a design-system color token to its live value, for native color
 * props (IconSymbol, Svg, ActivityIndicator) that can't consume a Tailwind
 * className — everything else should just use `className="text-primary"`.
 * Reactive to theme changes since it reads the live CSS variable.
 *
 * `overrides` lets one instance opt out of the theme default for a specific
 * mode (mirrors the old lightColor/darkColor props).
 *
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
